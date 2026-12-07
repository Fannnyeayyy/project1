/**
 * sj.service.js — logika SURAT JALAN (SJ)
 *
 *   attachSellIn / detachItem : pesanan Leadtime (Sell In) otomatis masuk SJ — digabung per pabrik + tanggal keluar + ETA,
 *                               maks. kapasitas truk terbesar di Master Trucks (lebih → SJ baru = truk baru)
 *   pickVehicle               : truk dari Master Trucks — 1 truk = 1 SJ aktif, muatan ≤ kapasitas truk
 *   createSellOut             : admin membuat SJ Sell Out: driver, truk, beberapa tujuan (multi-drop), banyak SKU per tujuan
 *   assignDriver / cancelSJ   : admin memilih driver (sebelum diterima) / membatalkan SJ
 *   advance / reportIssue     : alur driver per tahap (lihat utils/tracking.util.js)
 *   changeEta                 : driver memundurkan ETA kalau akan telat (maks. 7 hari dari ETA awal) → indikator merah
 *   requestFM / decideFM      : force majeure — driver mengajukan, admin menyetujui / menolak (disetujui = tidak dihitung KPI)
 *   driverKpi                 : KPI driver — tepat waktu, pemenuhan, kurang/rusak, denda
 *   applyServiceLevel         : SJ Sell Out selesai → Service Level bulan itu (kurang + rusak = lose sales)
 *
 * Item SKU = baris leadtime_deliveries (deliveryNoteId + stopId). Status & tahap item selalu disamakan dengan SJ-nya,
 * jadi tab Leadtime, Dashboard, Service Level, dan Kartu Stok tetap membaca per SKU.
 */
const { Op } = require('sequelize');
const User = require('../../models/user.model');
const { LeadtimeDelivery, ServiceLevelPerformance } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { Location } = require('../../models/tracking.model');
const { DeliveryNote, DeliveryStop, DeliveryLog } = require('../../models/deliveryNote.model');
const repo = require('../detail/detail.repository');
const { getPriceForDate } = require('../../utils/productPrice.util');
const { stepLabel, LAST_STEP, TRUCK_CAPACITY, ACTIVE_SJ_STATUS } = require('../../utils/tracking.util');
const { Vehicle } = require('../../models/vehicle.model');
const { savePhotos } = require('../../utils/upload.util');

const ACCOUNTS = ['indomaret', 'alfamart', 'mt', 'gt'];
const PENALTY_THRESHOLD = 1000000; // salah kirim (kurang + rusak) di atas Rp1 juta → driver menanggung
const PENALTY_RATE = 0.1;          // 10% dari nilai barang
const MAX_ETA_SHIFT_DAYS = 7;      // driver boleh mundurkan ETA maks. 1 minggu dari ETA awal
const DONE_STATUS = ['Delivered', 'Delivered - Short'];

const pad = (n, w = 2) => String(n).padStart(w, '0');
const addDaysIso = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return isoDay(d); };
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
class SJError extends Error { constructor(message, code = 422) { super(message); this.code = code; } }

// ── data lengkap 1 SJ (detail, halaman driver)
const fullInclude = () => [
  { model: Location, as: 'origin', paranoid: false },
  { model: User, as: 'driver', attributes: ['id', 'username'] },
  { model: Vehicle, as: 'vehicle', paranoid: false, attributes: ['id', 'plate', 'type', 'capacity'] },
  { model: DeliveryStop, as: 'stops', include: [{ model: Location, as: 'destination', paranoid: false }] },
  {
    model: LeadtimeDelivery, as: 'items',
    include: [
      { model: Product, attributes: ['id', 'name', 'qtyPerCarton'] },
      { model: Brand, attributes: ['id', 'name'] },
    ],
  },
  { model: DeliveryLog, as: 'logs' },
];
const fullOrder = [
  [{ model: DeliveryStop, as: 'stops' }, 'seq', 'ASC'],
  [{ model: LeadtimeDelivery, as: 'items' }, 'id', 'ASC'],
  [{ model: DeliveryLog, as: 'logs' }, 'createdAt', 'ASC'],
  [{ model: DeliveryLog, as: 'logs' }, 'id', 'ASC'],
];
const getFull = (id) => DeliveryNote.findByPk(id, { include: fullInclude(), order: fullOrder });

// ── ringkas untuk daftar (Order Tracking, Dashboard)
const listInclude = () => [
  { model: Location, as: 'origin', paranoid: false, attributes: ['id', 'name', 'city', 'type'] },
  { model: User, as: 'driver', attributes: ['id', 'username'] },
  { model: Vehicle, as: 'vehicle', paranoid: false, attributes: ['id', 'plate', 'type', 'capacity'] },
  { model: DeliveryStop, as: 'stops', include: [{ model: Location, as: 'destination', paranoid: false, attributes: ['id', 'name', 'city', 'account'] }] },
  {
    model: LeadtimeDelivery, as: 'items',
    attributes: ['id', 'productId', 'account', 'qtyOrder', 'qtyLoaded', 'qtyReceived', 'qtyShort', 'qtyDamaged', 'stopId', 'status'],
    include: [{ model: Product, attributes: ['id', 'name'] }],
  },
];
const list = async ({ direction, status, driverId, from } = {}) => {
  const where = {};
  if (direction) where.direction = direction;
  if (status) where.status = status;
  if (driverId) where.driverId = parseInt(driverId);
  if (from) where.departDate = { [Op.gte]: from };
  return DeliveryNote.findAll({
    where, include: listInclude(),
    order: [['departDate', 'DESC'], ['id', 'DESC'], [{ model: DeliveryStop, as: 'stops' }, 'seq', 'ASC']],
  });
};

const log = (note, user, entry) => {
  const { photos, ...rest } = entry;
  return DeliveryLog.create({
    deliveryNoteId: note.id, userId: user?.id ?? null, username: user?.username ?? 'system', ...rest,
    photos: photos && photos.length ? JSON.stringify(photos) : null,
  });
};

// No. SJ berurutan per hari: SJ-20261207-001
const nextSjNo = async (date = new Date()) => {
  const prefix = `SJ-${isoDay(date).replace(/-/g, '')}-`;
  const last = await DeliveryNote.findOne({ where: { sjNo: { [Op.like]: `${prefix}%` } }, order: [['sjNo', 'DESC']], paranoid: false });
  const n = last ? parseInt(last.sjNo.slice(prefix.length)) + 1 : 1;
  return `${prefix}${pad(n, 3)}`;
};

// Samakan tahap/status/driver semua item dengan SJ-nya.
// Item yang tujuannya sudah selesai (status Delivered) tidak diubah statusnya lagi.
const syncItems = async (note, extra = {}) => {
  const where = { deliveryNoteId: note.id };
  await LeadtimeDelivery.update(
    { trackingStep: note.trackingStep, driverId: note.driverId, originId: note.originId, shipmentNo: note.sjNo, ...extra },
    { where },
  );
  const itemStatus = note.status === 'Delivered - Short' ? 'Delivered' : note.status;
  await LeadtimeDelivery.update(
    { status: itemStatus },
    { where: itemStatus === 'Delivered' || itemStatus === 'Cancelled' ? where : { ...where, status: { [Op.ne]: 'Delivered' } } },
  );
};

// ══════════════════════ SELL IN — otomatis dari Leadtime ══════════════════════
const defaultLocation = (type) => Location.findOne({ where: { type }, order: [['id', 'ASC']] });

// Kapasitas penggabungan Sell In = truk terbesar di Master Trucks (cadangan: TRUCK_CAPACITY)
const sellInCapacity = async () => (await Vehicle.max('capacity')) || TRUCK_CAPACITY;

const attachSellIn = async (item, user = null) => {
  if (item.direction === 'outbound' || item.deliveryNoteId || item.status !== 'On Process') return null;
  const [factory, warehouse] = await Promise.all([defaultLocation('factory'), defaultLocation('warehouse')]);
  if (!factory || !warehouse) return null; // belum ada lokasi → belum bisa dibuat SJ
  const departDate = item.tanggalKeluarPabrik || isoDay();

  // SJ yang belum diterima driver, dari pabrik & tanggal & ETA yang sama, dan masih muat
  const candidates = await DeliveryNote.findAll({
    where: { direction: 'inbound', trackingStep: 1, status: 'On Process', originId: factory.id, departDate },
    include: [
      { model: DeliveryStop, as: 'stops', where: { eta: item.eta } },
      { model: LeadtimeDelivery, as: 'items', attributes: ['qtyOrder'] },
      { model: Vehicle, as: 'vehicle', paranoid: false, attributes: ['capacity'] },
    ],
  });
  // Batas tiap SJ: kapasitas truk yang sudah dipasang admin; kalau belum ada truk → truk terbesar yang terdaftar
  const maxCapacity = await sellInCapacity();
  let note = candidates.find((n) => n.items.reduce((a, x) => a + x.qtyOrder, 0) + item.qtyOrder <= (n.vehicle?.capacity || maxCapacity));
  let stop = note?.stops[0];
  if (!note) {
    note = await DeliveryNote.create({ sjNo: await nextSjNo(new Date(`${departDate}T12:00:00`)), direction: 'inbound', originId: factory.id, departDate });
    stop = await DeliveryStop.create({ deliveryNoteId: note.id, seq: 1, destinationId: warehouse.id, eta: item.eta, etaOriginal: item.eta });
    await log(note, user, { event: 'step', step: 1, label: stepLabel(1), note: 'Auto-created from Sell In order (Leadtime)' });
  }
  await item.update({
    deliveryNoteId: note.id, stopId: stop.id, originId: factory.id, destinationId: warehouse.id,
    shipmentNo: note.sjNo, trackingStep: note.trackingStep, driverId: note.driverId,
  });
  return note;
};

const detachItem = async (item) => {
  const noteId = item.deliveryNoteId;
  await item.update({ deliveryNoteId: null, stopId: null, shipmentNo: null, trackingStep: null, driverId: null, originId: null, destinationId: null });
  const left = await LeadtimeDelivery.count({ where: { deliveryNoteId: noteId } });
  if (!left) { // SJ kosong → hapus
    await DeliveryStop.destroy({ where: { deliveryNoteId: noteId } });
    await DeliveryLog.destroy({ where: { deliveryNoteId: noteId } });
    await DeliveryNote.destroy({ where: { id: noteId } });
  }
};

// ══════════════════════ ATURAN DRIVER ══════════════════════
// 1 driver hanya boleh memegang 1 SJ aktif (On Process / Delayed) — termasuk yang belum ia terima.
// Driver baru bisa diberi SJ lagi setelah SJ-nya selesai atau dibatalkan.
const heldSJOf = (driverId, exceptId = 0) => DeliveryNote.findOne({
  where: { driverId, status: { [Op.in]: ACTIVE_SJ_STATUS }, id: { [Op.ne]: exceptId } },
  attributes: ['id', 'sjNo', 'trackingStep'],
});
// Truk dari Master Trucks: harus ada, tidak sedang dipakai SJ aktif lain (1 truk = 1 SJ), dan muat
const pickVehicle = async (vehicleId, load, exceptId = 0) => {
  const v = vehicleId ? await Vehicle.findByPk(vehicleId) : null;
  if (!v) throw new SJError('Pilih truk dari Master Trucks');
  const used = await DeliveryNote.findOne({
    where: { vehicleId: v.id, status: { [Op.in]: ACTIVE_SJ_STATUS }, id: { [Op.ne]: exceptId } }, attributes: ['sjNo'],
  });
  if (used) throw new SJError(`Truk ${v.plate} sedang dipakai ${used.sjNo}`, 409);
  if (load > v.capacity) {
    throw new SJError(`Muatan ${load} karton melebihi kapasitas ${v.type} ${v.plate} (${v.capacity} karton). Pilih truk yang lebih besar atau pecah SJ`);
  }
  return v;
};
const busyMessage = (driver, held) => `${driver.username} masih memegang ${held.sjNo}. 1 driver hanya boleh 1 surat jalan — tunggu sampai selesai atau pilih driver lain`;

// Daftar driver + SJ yang sedang dipegang (untuk dropdown admin)
const driversWithLoad = async () => {
  const [drivers, held] = await Promise.all([
    User.findAll({ where: { role: 'driver' }, attributes: ['id', 'username'], order: [['username', 'ASC']] }),
    DeliveryNote.findAll({ where: { status: { [Op.in]: ACTIVE_SJ_STATUS }, driverId: { [Op.ne]: null } }, attributes: ['id', 'sjNo', 'driverId', 'trackingStep'] }),
  ]);
  return drivers.map((d) => {
    const h = held.find((x) => x.driverId === d.id);
    return { id: d.id, username: d.username, busy: h ? { id: h.id, sjNo: h.sjNo, trackingStep: h.trackingStep } : null };
  });
};

// ══════════════════════ SELL OUT — dibuat admin ══════════════════════
// body: { driverId, vehicleId, notes, stops: [{ destinationId, eta, items: [{ productId, qty }] }] }
const createSellOut = async (body, user) => {
  const errors = {};
  const driver = body.driverId ? await User.findByPk(body.driverId) : null;
  if (!driver || driver.role !== 'driver') errors.driverId = 'Driver wajib dipilih';
  else {
    const held = await heldSJOf(driver.id);
    if (held) errors.driverId = busyMessage(driver, held);
  }
  if (!body.vehicleId) errors.vehicleId = 'Pilih truk dari Master Trucks';
  const [warehouse] = await Promise.all([defaultLocation('warehouse')]);
  if (!warehouse) errors.originId = 'Belum ada lokasi Warehouse di Master Table';
  const stops = Array.isArray(body.stops) ? body.stops : [];
  if (!stops.length) errors.stops = 'Tambahkan minimal 1 tujuan';

  const today = isoDay();
  const perProduct = {};
  const checked = [];
  for (const [i, s] of stops.entries()) {
    const label = stops.length > 1 ? `Tujuan ${i + 1}: ` : '';
    const dest = s.destinationId ? await Location.findByPk(s.destinationId) : null;
    if (!dest || dest.type !== 'customer') { errors.stops = `${label}pilih customer`; break; }
    if (!ACCOUNTS.includes(dest.account)) { errors.stops = `${label}customer belum punya channel`; break; }
    if (!s.eta || s.eta < today) { errors.stops = `${label}ETA wajib diisi dan tidak boleh sebelum hari ini`; break; }
    // ETA multi-drop harus urut sesuai rute
    if (i > 0 && s.eta < stops[i - 1].eta) { errors.stops = `${label}ETA tidak boleh lebih awal dari tujuan sebelumnya`; break; }
    if (stops.slice(0, i).some((x) => String(x.destinationId) === String(s.destinationId))) { errors.stops = `${label}customer sudah ada di tujuan lain`; break; }
    const items = Array.isArray(s.items) ? s.items : [];
    if (!items.length) { errors.stops = `${label}tambahkan minimal 1 SKU`; break; }
    const seen = new Set();
    for (const it of items) {
      const qty = parseInt(it.qty);
      const product = it.productId ? await Product.findByPk(it.productId, { include: [{ model: SubBrand }] }) : null;
      if (!product) { errors.stops = `${label}ada SKU yang belum dipilih`; break; }
      if (seen.has(product.id)) { errors.stops = `${label}${product.name} dobel, gabungkan qty-nya`; break; }
      seen.add(product.id);
      if (isNaN(qty) || qty < 1) { errors.stops = `${label}qty ${product.name} minimal 1 karton`; break; }
      perProduct[product.id] = { product, qty: (perProduct[product.id]?.qty || 0) + qty };
      it._product = product;
    }
    if (errors.stops) break;
    checked.push({ ...s, dest });
  }
  if (Object.keys(errors).length) throw Object.assign(new SJError(Object.values(errors)[0]), { errors });
  const total = Object.values(perProduct).reduce((n, x) => n + x.qty, 0);
  const vehicle = await pickVehicle(body.vehicleId, total);
  const plate = vehicle.plate;

  // Stok bebas per SKU (stok gudang − yang sudah dipesan SJ lain yang belum berangkat) harus cukup
  for (const { product, qty } of Object.values(perProduct)) {
    const info = await repo.stockInfo(product.id);
    if (info.free < qty) throw new SJError(`Stok ${product.name} tidak cukup: diminta ${qty}, sisa bebas ${info.free} karton`);
  }

  const departDate = today;
  const note = await DeliveryNote.create({
    sjNo: await nextSjNo(), direction: 'outbound', originId: warehouse.id, driverId: driver.id, vehicleId: vehicle.id, vehiclePlate: plate, departDate,
    notes: body.notes ? String(body.notes).trim().slice(0, 500) : null,
  });
  let totalQty = 0;
  for (const [i, s] of checked.entries()) {
    const stop = await DeliveryStop.create({ deliveryNoteId: note.id, seq: i + 1, destinationId: s.dest.id, account: s.dest.account, eta: s.eta, etaOriginal: s.eta });
    for (const it of s.items) {
      const p = it._product;
      const qty = parseInt(it.qty);
      totalQty += qty;
      await LeadtimeDelivery.create({
        direction: 'outbound', account: s.dest.account, brandId: p.sub_brand.brandId, subBrandId: p.subBrandId, productId: p.id,
        qtyOrder: qty, tanggalKeluarPabrik: departDate, eta: s.eta, status: 'On Process',
        deliveryNoteId: note.id, stopId: stop.id, originId: warehouse.id, destinationId: s.dest.id,
        driverId: driver.id, trackingStep: 1, shipmentNo: note.sjNo,
      });
    }
  }
  await log(note, user, {
    event: 'step', step: 1, label: stepLabel(1), qty: totalQty,
    note: `${Object.keys(perProduct).length} SKU · ${checked.length} tujuan · driver ${driver.username} · ${vehicle.type} ${plate} (${total}/${vehicle.capacity} ctn)`,
  });
  return getFull(note.id);
};

// ══════════════════════ ADMIN ══════════════════════
const assignDriver = async (id, body, user) => {
  const note = await DeliveryNote.findByPk(id, { include: [{ model: LeadtimeDelivery, as: 'items', attributes: ['qtyOrder'] }] });
  if (!note) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (note.trackingStep > 1 || !ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError('Driver hanya bisa diganti sebelum SJ diterima driver');
  const driver = body.driverId ? await User.findByPk(body.driverId) : null;
  if (!driver || driver.role !== 'driver') throw new SJError('Driver wajib dipilih');
  const held = await heldSJOf(driver.id, note.id);
  if (held) throw new SJError(busyMessage(driver, held), 409);
  const load = note.items.reduce((a, x) => a + x.qtyOrder, 0);
  const vehicle = await pickVehicle(body.vehicleId, load, note.id);
  const changed = note.driverId && note.driverId !== driver.id;
  await note.update({ driverId: driver.id, vehicleId: vehicle.id, vehiclePlate: vehicle.plate });
  await syncItems(note);
  await log(note, user, {
    event: 'admin', step: note.trackingStep, label: changed ? 'Driver Changed' : 'Driver Assigned',
    note: `${driver.username} · ${vehicle.type} ${vehicle.plate} (${load}/${vehicle.capacity} ctn)`,
  });
  return getFull(note.id);
};

const cancelSJ = async (id, reason, user) => {
  const note = await DeliveryNote.findByPk(id, { include: [{ model: LeadtimeDelivery, as: 'items' }] });
  if (!note) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  if (note.trackingStep >= 6) throw new SJError('Driver sudah sampai di tujuan — selesaikan pengirimannya, jangan dibatalkan', 400);
  const text = String(reason || '').trim();
  if (!text) throw new SJError('Alasan pembatalan wajib diisi');

  let restored = 0;
  if (note.direction === 'outbound' && note.stockApplied) { // stok sudah keluar → dikembalikan ke batch asal
    for (const it of note.items) {
      const batches = JSON.parse(it.stockBatches || '[]');
      if (!batches.length) continue;
      await repo.restoreStock(it, batches, user);
      restored += batches.reduce((a, b) => a + b.qty, 0);
      await it.update({ stockApplied: false, stockBatches: null });
    }
  }
  await note.update({ status: 'Cancelled', notes: text.slice(0, 500), stockApplied: false });
  await syncItems(note);
  await log(note, user, { event: 'cancel', step: note.trackingStep, label: 'Cancelled', note: text + (restored ? ` · ${restored} karton kembali ke stok gudang` : '') });
  return { note: await getFull(note.id), restored };
};

// ══════════════════════ DRIVER ══════════════════════
const toInt = (v) => (v === '' || v === null || v === undefined ? NaN : parseInt(v));
const currentStop = (note) => note.stops.find((s) => s.status !== 'done');

// 1 driver hanya boleh menjalankan 1 SJ (yang sudah diterima & belum selesai)
const activeSJOf = (driverId, exceptId) => DeliveryNote.findOne({
  where: { driverId, trackingStep: { [Op.between]: [2, 7] }, status: { [Op.in]: ACTIVE_SJ_STATUS }, id: { [Op.ne]: exceptId } },
});

const lossOf = async (items) => {
  let value = 0;
  for (const it of items) {
    const lost = (it.qtyShort || 0) + (it.qtyDamaged || 0);
    if (lost > 0) value += lost * (await getPriceForDate(it.productId, it.eta));
  }
  return value;
};

const advance = async (id, driver, body, gps = {}) => {
  const note = await getFull(id);
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  const step = note.trackingStep;
  const next = step + 1;
  if (body.step !== undefined && toInt(body.step) !== next) throw new SJError('Tahap surat jalan sudah berubah, muat ulang halaman', 409);
  if (next > LAST_STEP) throw new SJError('Surat jalan sudah selesai', 400);

  const noteText = String(body.note || '').trim().slice(0, 500) || null;
  const photos = savePhotos(body.photos);
  const items = note.items;
  const stop = currentStop(note);
  const upd = { trackingStep: next, status: 'On Process' };
  const entry = { event: 'step', step: next, label: stepLabel(next), note: noteText, photos };
  let finished = false;

  if (next === 2) { // Terima SJ
    const busy = await activeSJOf(driver.id, note.id);
    if (busy) throw new SJError(`Selesaikan dulu surat jalan ${busy.sjNo} sebelum menerima SJ baru`, 409);
    entry.qty = items.reduce((a, x) => a + x.qtyOrder, 0);
    entry.note = [`${items.length} SKU diperiksa & diterima`, noteText].filter(Boolean).join(' · ');
  }

  if (next === 3) { // Muat per SKU
    const input = Object.fromEntries((body.items || []).map((x) => [String(x.id), x]));
    const loaded = [];
    for (const it of items) {
      const q = input[it.id] !== undefined ? toInt(input[it.id].qtyLoaded) : it.qtyOrder;
      if (isNaN(q) || q < 0) throw new SJError(`Qty dimuat ${it.product?.name} tidak valid`);
      if (q > it.qtyOrder) throw new SJError(`Qty dimuat ${it.product?.name} tidak boleh lebih dari SJ (${it.qtyOrder})`);
      loaded.push([it, q]);
    }
    const total = loaded.reduce((a, [, q]) => a + q, 0);
    if (total < 1) throw new SJError('Belum ada barang yang dimuat');
    if (note.direction === 'outbound') { // stok gudang harus ada
      const need = {};
      for (const [it, q] of loaded) need[it.productId] = { name: it.product?.name, q: (need[it.productId]?.q || 0) + q };
      for (const [pid, n] of Object.entries(need)) {
        const info = await repo.stockInfo(parseInt(pid), null);
        if (info.available < n.q) throw new SJError(`Stok ${n.name} di gudang tinggal ${info.available} karton`);
      }
    }
    for (const [it, q] of loaded) await it.update({ qtyLoaded: q });
    const diff = loaded.filter(([it, q]) => q !== it.qtyOrder);
    entry.qty = total;
    entry.note = [diff.length ? `${diff.length} SKU beda dari SJ: ${diff.map(([it, q]) => `${it.product?.name} ${q}/${it.qtyOrder}`).join(', ')}` : 'Semua SKU sesuai SJ', noteText].filter(Boolean).join(' · ');
  }

  if (next === 4) { // Verifikasi SJ bersama petugas
    const checker = String(body.checkerName || '').trim();
    if (!checker) throw new SJError('Nama petugas yang memverifikasi wajib diisi');
    upd.checkerName = checker.slice(0, 100);
    entry.note = [`Diverifikasi bersama ${upd.checkerName}`, noteText].filter(Boolean).join(' · ');
  }

  if (next === 5 && step === 4 && note.direction === 'outbound' && !note.stockApplied) { // berangkat → stok keluar FEFO
    const fefo = [];
    for (const it of items.filter((x) => (x.qtyLoaded || 0) > 0)) {
      const used = await repo.deductStockFEFO(it.productId, it.qtyLoaded, {
        user: driver, leadtimeId: it.id, deliveryNoteId: note.id, reference: note.sjNo, note: `Sell Out via ${note.sjNo}`,
      });
      await it.update({ stockApplied: true, stockBatches: JSON.stringify(used) });
      fefo.push(`${it.product?.name}: ${used.map((u) => `${u.qty} exp ${u.expiredDate}`).join(', ')}`);
    }
    upd.stockApplied = true;
    entry.note = [`Stok keluar FEFO — ${fefo.join(' | ')}`, noteText].filter(Boolean).join(' · ');
  }
  if (next === 5 && step !== 4) throw new SJError('Tahap tidak valid', 400);

  if (next === 6) { // Check in di tujuan saat ini
    if (!stop) throw new SJError('Semua tujuan sudah selesai', 400);
    await stop.update({ status: 'arrived', arrivedAt: new Date() });
    Object.assign(entry, gps, { stopId: stop.id, label: `${stepLabel(6)} — ${stop.destination?.name}` });
  }

  if (next === 7) { // Bongkar & cek per SKU di tujuan ini
    if (!stop) throw new SJError('Semua tujuan sudah selesai', 400);
    const receivedBy = String(body.receivedBy || '').trim();
    if (!receivedBy) throw new SJError('Nama penerima wajib diisi');
    const input = Object.fromEntries((body.items || []).map((x) => [String(x.id), x]));
    const stopItems = items.filter((x) => x.stopId === stop.id);
    let short = 0; let damaged = 0; let received = 0;
    const rows = [];
    for (const it of stopItems) {
      const loaded = it.qtyLoaded ?? it.qtyOrder;
      const sh = input[it.id] ? toInt(input[it.id].qtyShort || 0) : 0;
      const dm = input[it.id] ? toInt(input[it.id].qtyDamaged || 0) : 0;
      if (isNaN(sh) || isNaN(dm) || sh < 0 || dm < 0) throw new SJError(`Qty kurang/rusak ${it.product?.name} tidak valid`);
      if (sh + dm > loaded) throw new SJError(`Kurang + rusak ${it.product?.name} melebihi qty dimuat (${loaded})`);
      rows.push([it, loaded - sh - dm, sh, dm]);
      short += sh; damaged += dm; received += loaded - sh - dm;
    }
    if ((short || damaged) && !noteText) throw new SJError('Ada barang kurang / rusak, isi catatannya');
    for (const [it, rc, sh, dm] of rows) {
      await it.update({ qtyReceived: rc, qtyShort: sh, qtyDamaged: dm, receivedBy: receivedBy.slice(0, 100), status: 'Delivered' });
    }
    await stop.update({ status: 'done', doneAt: new Date(), receivedBy: receivedBy.slice(0, 100) });
    Object.assign(entry, {
      stopId: stop.id, qty: received, label: `${stepLabel(7)} — ${stop.destination?.name}`,
      note: [`Diterima oleh ${receivedBy}`, short ? `kurang ${short}` : null, damaged ? `rusak ${damaged}` : null, noteText].filter(Boolean).join(' · '),
    });
    const remaining = note.stops.filter((s) => s.id !== stop.id && s.status !== 'done');
    if (remaining.length) {
      upd.trackingStep = 5; // lanjut ke tujuan berikutnya
    } else {
      finished = true;
    }
  }
  if (next === 8) throw new SJError('Tahap tidak valid', 400);

  await note.update(upd);
  await log(note, driver, entry);

  if (finished) await finishSJ(note, driver);
  else await syncItems(note);
  return getFull(note.id);
};

// Semua tujuan selesai → hitung pemenuhan, kerugian, denda; Sell In menambah stok gudang
const finishSJ = async (note, user, at = new Date()) => {
  const items = await LeadtimeDelivery.findAll({ where: { deliveryNoteId: note.id } });
  const ordered = items.reduce((a, x) => a + x.qtyOrder, 0);
  const received = items.reduce((a, x) => a + (x.qtyReceived || 0), 0);
  const lossValue = await lossOf(items);
  const penalty = lossValue > PENALTY_THRESHOLD ? Math.round(lossValue * PENALTY_RATE) : 0;
  await note.update({
    trackingStep: LAST_STEP, status: received < ordered ? 'Delivered - Short' : 'Delivered', completedAt: at, lossValue, penalty,
  });
  await syncItems(note);
  if (note.direction === 'inbound') for (const it of items) await repo.applyStock(it, user); // stok + qty diterima baik
  if (note.direction === 'outbound') await applyServiceLevel(items, at);
  const pct = ordered ? ((received / ordered) * 100).toFixed(1) : '0';
  await log(note, user, {
    event: 'step', step: LAST_STEP, label: stepLabel(LAST_STEP), qty: received,
    note: `Pemenuhan ${received}/${ordered} (${pct}%)${penalty ? ` · denda driver Rp${penalty.toLocaleString('id-ID')}` : ''}`,
  });
};

const reportIssue = async (id, driver, body, gps = {}) => {
  const note = await DeliveryNote.findByPk(id);
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  if (note.trackingStep < 2) throw new SJError('Terima SJ dulu sebelum melapor kendala', 400);
  const text = String(body.note || '').trim();
  if (!text) throw new SJError('Jelaskan kendalanya');
  if (text.length > 500) throw new SJError('Catatan maks 500 karakter');
  await note.update({ status: 'Delayed', notes: text });
  await syncItems(note);
  await log(note, driver, { event: 'issue', step: note.trackingStep, label: 'Issue Reported', note: text, photos: savePhotos(body.photos), ...gps });
  return getFull(note.id);
};

// ══════════════════════ SERVICE LEVEL ══════════════════════
// SJ Sell Out selesai → baris Service Level (channel + SKU + bulan selesai):
//   totalSales += qty dipesan, actualSales += qty diterima customer → kurang + rusak otomatis jadi lose sales
const applyServiceLevel = async (items, at = new Date()) => {
  const periodDate = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-01`;
  for (const it of items) {
    if (!it.account) continue;
    const where = { account: it.account, productId: it.productId, periodDate };
    const row = await ServiceLevelPerformance.findOne({ where });
    const total = (row?.totalSales || 0) + it.qtyOrder;
    const actual = Math.min(total, (row?.actualSales || 0) + (it.qtyReceived || 0));
    const data = { totalSales: total, actualSales: actual, loseSales: total - actual, performance: total > 0 ? Number(((actual / total) * 100).toFixed(2)) : 0 };
    if (row) await row.update(data);
    else await ServiceLevelPerformance.create({ ...where, brandId: it.brandId, subBrandId: it.subBrandId, ...data });
  }
};

// ══════════════════════ ETA & FORCE MAJEURE ══════════════════════
// Driver memundurkan ETA tujuan yang sedang dituju. Tujuan sesudahnya ikut mundur supaya urutan rute tetap benar.
const changeEta = async (id, driver, body, gps = {}) => {
  const note = await getFull(id);
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  if (note.trackingStep < 2) throw new SJError('Terima SJ dulu sebelum mengubah ETA', 400);
  const stop = currentStop(note);
  if (!stop) throw new SJError('Semua tujuan sudah selesai', 400);
  if (stop.status === 'arrived') throw new SJError('Sudah check in di tujuan ini, ETA tidak bisa diubah', 400);
  const eta = String(body.eta || '').slice(0, 10);
  const max = addDaysIso(stop.etaOriginal || stop.eta, MAX_ETA_SHIFT_DAYS);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eta)) throw new SJError('Pilih tanggal ETA baru');
  if (eta < isoDay()) throw new SJError('ETA baru tidak boleh sebelum hari ini');
  if (eta <= stop.eta) throw new SJError(`ETA baru harus setelah ETA sekarang (${stop.eta})`);
  if (eta > max) throw new SJError(`ETA maksimal mundur ${MAX_ETA_SHIFT_DAYS} hari dari ETA awal (paling lambat ${max})`);
  const reason = String(body.note || '').trim();
  if (!reason) throw new SJError('Alasan perubahan ETA wajib diisi');

  const old = stop.eta;
  await stop.update({ eta, etaOriginal: stop.etaOriginal || old });
  for (const s of note.stops.filter((x) => x.seq > stop.seq && x.status !== 'done' && x.eta < eta)) {
    await s.update({ eta, etaOriginal: s.etaOriginal || s.eta });
  }
  await note.update({ status: 'Delayed' });
  await syncItems(note);
  await log(note, driver, {
    event: 'eta', step: note.trackingStep, stopId: stop.id, label: 'ETA Updated',
    note: `${stop.destination?.name}: ${old} → ${eta} · ${reason.slice(0, 400)}`, photos: savePhotos(body.photos), ...gps,
  });
  return getFull(note.id);
};

// Force majeure (bencana, jalan ditutup, dll.): driver mengajukan, admin memutuskan.
// Disetujui → keterlambatan SJ ini tidak dihitung pelanggaran di KPI driver.
const requestFM = async (id, driver, body, gps = {}) => {
  const note = await DeliveryNote.findByPk(id);
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  if (note.trackingStep < 2) throw new SJError('Terima SJ dulu sebelum mengajukan force majeure', 400);
  if (note.fmStatus === 'requested') throw new SJError('Pengajuan force majeure masih menunggu keputusan admin', 409);
  if (note.fmStatus === 'approved') throw new SJError('Force majeure SJ ini sudah disetujui', 409);
  const reason = String(body.note || '').trim();
  if (!reason) throw new SJError('Jelaskan kejadiannya');
  await note.update({ fmStatus: 'requested', fmReason: reason.slice(0, 500), status: 'Delayed' });
  await syncItems(note);
  await log(note, driver, { event: 'fm', step: note.trackingStep, label: 'Force Majeure Requested', note: reason.slice(0, 500), photos: savePhotos(body.photos), ...gps });
  return getFull(note.id);
};

const decideFM = async (id, body, user) => {
  const note = await DeliveryNote.findByPk(id);
  if (!note) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (note.fmStatus !== 'requested') throw new SJError('Tidak ada pengajuan force majeure yang menunggu', 400);
  const approve = body.approve === true || body.approve === 'true';
  const text = String(body.note || '').trim();
  if (!approve && !text) throw new SJError('Alasan penolakan wajib diisi');
  await note.update({ fmStatus: approve ? 'approved' : 'rejected' });
  await log(note, user, {
    event: 'fm', step: note.trackingStep, label: approve ? 'Force Majeure Approved' : 'Force Majeure Rejected',
    note: [approve ? 'Tidak dihitung pelanggaran KPI' : null, text || null].filter(Boolean).join(' · '),
  });
  return getFull(note.id);
};

// ══════════════════════ KPI DRIVER ══════════════════════
// Dihitung dari SJ yang SELESAI dalam periode (tanggal selesai):
//   tepat waktu  = semua tujuan di-check in paling lambat di ETA AWAL (bukan ETA yang sudah dimundurkan)
//   force majeure disetujui → tidak dihitung di persentase tepat waktu
//   pemenuhan    = qty diterima / qty SJ; kurang = tanggung jawab driver; rusak = lose sales; denda dari SJ
const driverKpi = async ({ from, to, driverId } = {}) => {
  const where = { status: { [Op.in]: DONE_STATUS }, driverId: { [Op.ne]: null } };
  if (driverId) where.driverId = parseInt(driverId);
  if (from || to) {
    where.completedAt = {};
    if (from) where.completedAt[Op.gte] = new Date(`${from}T00:00:00`);
    if (to) where.completedAt[Op.lte] = new Date(`${to}T23:59:59`);
  }
  const [notes, drivers, active] = await Promise.all([
    DeliveryNote.findAll({
      where,
      attributes: ['id', 'driverId', 'direction', 'status', 'fmStatus', 'lossValue', 'penalty', 'completedAt'],
      include: [
        { model: Vehicle, as: 'vehicle', paranoid: false, attributes: ['capacity'] },
        { model: DeliveryStop, as: 'stops', attributes: ['id', 'eta', 'etaOriginal', 'arrivedAt'] },
        { model: LeadtimeDelivery, as: 'items', attributes: ['id', 'qtyOrder', 'qtyReceived', 'qtyShort', 'qtyDamaged'] },
      ],
    }),
    User.findAll({ where: { role: 'driver', ...(driverId ? { id: parseInt(driverId) } : {}) }, attributes: ['id', 'username'], order: [['username', 'ASC']] }),
    DeliveryNote.findAll({ where: { status: { [Op.in]: ACTIVE_SJ_STATUS }, driverId: { [Op.ne]: null } }, attributes: ['driverId', 'trackingStep', 'fmStatus'] }),
  ]);
  const blank = (d) => ({
    driverId: d.id, username: d.username, trips: 0, sellIn: 0, sellOut: 0, onTime: 0, late: 0, fmExcused: 0, etaChanged: 0,
    ordered: 0, received: 0, short: 0, damaged: 0, lossValue: 0, penalty: 0, penaltyCount: 0,
    activeSJ: 0, waitingSJ: 0, fmPending: 0, fillSum: 0, fillCount: 0,
  });
  const byId = new Map(drivers.map((d) => [d.id, blank(d)]));
  for (const n of notes) {
    const k = byId.get(n.driverId);
    if (!k) continue;
    k.trips += 1;
    k[n.direction === 'inbound' ? 'sellIn' : 'sellOut'] += 1;
    const late = n.stops.some((s) => !s.arrivedAt || isoDay(new Date(s.arrivedAt)) > (s.etaOriginal || s.eta));
    if (n.stops.some((s) => s.etaOriginal && s.eta !== s.etaOriginal)) k.etaChanged += 1;
    if (n.fmStatus === 'approved') k.fmExcused += 1;
    else if (late) k.late += 1;
    else k.onTime += 1;
    for (const it of n.items) {
      k.ordered += it.qtyOrder; k.received += it.qtyReceived || 0; k.short += it.qtyShort || 0; k.damaged += it.qtyDamaged || 0;
    }
    // Keterisian truk = muatan SJ ÷ kapasitas truknya
    if (n.vehicle?.capacity) { k.fillSum += Math.min(1, n.items.reduce((a, x) => a + x.qtyOrder, 0) / n.vehicle.capacity); k.fillCount += 1; }
    k.lossValue += Number(n.lossValue || 0);
    k.penalty += Number(n.penalty || 0);
    if (Number(n.penalty) > 0) k.penaltyCount += 1;
  }
  for (const a of active) {
    const k = byId.get(a.driverId);
    if (!k) continue;
    if (a.trackingStep >= 2) k.activeSJ += 1; else k.waitingSJ += 1;
    if (a.fmStatus === 'requested') k.fmPending += 1;
  }
  return [...byId.values()].map((k) => {
    const counted = k.onTime + k.late;
    return {
      ...k,
      onTimePct: counted ? Number(((k.onTime / counted) * 100).toFixed(1)) : null,
      fulfillmentPct: k.ordered ? Number(((k.received / k.ordered) * 100).toFixed(2)) : null,
      fillPct: k.fillCount ? Number(((k.fillSum / k.fillCount) * 100).toFixed(1)) : null,
    };
  });
};

// SJ milik driver: active = belum selesai (termasuk yang menunggu diterima), history = selesai / batal
// History dibatasi 30 SJ terakhir: ambil id-nya dulu, baru data lengkapnya (jauh lebih ringan daripada ambil semua lalu dipotong)
const driverList = async (driverId, scope) => {
  const history = scope === 'history';
  const where = { driverId, status: { [Op.in]: history ? ['Delivered', 'Delivered - Short', 'Cancelled'] : ACTIVE_SJ_STATUS } };
  if (history) {
    const ids = await DeliveryNote.findAll({ where, attributes: ['id'], order: [['departDate', 'DESC'], ['id', 'DESC']], limit: 30, raw: true });
    where.id = { [Op.in]: ids.map((x) => x.id) };
  }
  return DeliveryNote.findAll({
    where, include: fullInclude(),
    order: [['departDate', history ? 'DESC' : 'ASC'], ['id', history ? 'DESC' : 'ASC'], ...fullOrder],
  });
};

module.exports = {
  SJError, getFull, list, driversWithLoad, heldSJOf, sellInCapacity, pickVehicle, nextSjNo, attachSellIn, detachItem, createSellOut, assignDriver, cancelSJ,
  advance, finishSJ, reportIssue, driverList, syncItems, changeEta, requestFM, decideFM, driverKpi, applyServiceLevel,
  PENALTY_THRESHOLD, PENALTY_RATE, MAX_ETA_SHIFT_DAYS,
};