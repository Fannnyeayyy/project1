/**
 * sj.service.js — logika SURAT JALAN (SJ)
 *
 *   attachSellIn / detachItem : pesanan Leadtime (Sell In) otomatis masuk SJ — digabung per pabrik + tanggal keluar + ETA,
 *                               maks. kapasitas truk terbesar di Master Trucks (lebih → SJ baru = truk baru)
 *   pickVehicle               : truk dari Master Trucks — 1 truk = 1 SJ aktif, muatan ≤ kapasitas truk
 *   createSellOut             : admin membuat SJ Sell Out: driver, truk, beberapa tujuan (multi-drop), banyak SKU per tujuan.
 *                               Berangkat HARI INI, ETA otomatis = hari ini + ETA_DAYS (3) untuk semua tujuan
 *   assignDriver / cancelSJ   : admin memilih driver (sebelum diterima) / membatalkan SJ
 *   advance / reportIssue     : alur driver per tahap (lihat utils/tracking.util.js)
 *   sweepOverdue              : dijalankan server tiap 10 menit —
 *                                 lewat ETA & belum check in → Delayed (driver wajib isi alasan sebelum lanjut)
 *                                 hari ke-CANCEL_AFTER_DAYS (10) & belum check in → batal otomatis:
 *                                   belum berangkat → Cancelled · sudah di jalan → Returning (barang dibawa balik)
 *   explainDelay / returnSJ   : driver mengisi alasan telat / konfirmasi barang sudah kembali (stok Sell Out masuk lagi)
 *   requestFM / decideFM      : force majeure — driver mengajukan, admin menyetujui / menolak (disetujui = tidak dihitung KPI)
 *   recordPosition / liveMap  : HP driver kirim GPS tiap 10 menit selama On the Way → peta Live (posisi terakhir + jejak)
 *   driverKpi                 : KPI driver — tepat waktu, pemenuhan, kurang/rusak, denda
 *   applyServiceLevel         : SJ Sell Out selesai → Service Level bulan itu (kurang + rusak = lose sales)
 *
 * Item SKU = baris leadtime_deliveries (deliveryNoteId + stopId). Status & tahap item selalu disamakan dengan SJ-nya,
 * jadi tab Leadtime, Dashboard, Service Level, dan Kartu Stok tetap membaca per SKU.
 */
const { Op, literal } = require('sequelize');
const User = require('../../models/user.model');
const { LeadtimeDelivery, ServiceLevelPerformance } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { Location } = require('../../models/tracking.model');
const { DeliveryNote, DeliveryStop, DeliveryLog, TruckPosition } = require('../../models/deliveryNote.model');
const repo = require('../detail/detail.repository');
const { getPriceForDate } = require('../../utils/productPrice.util');
const {
  stepLabel, LAST_STEP, TRUCK_CAPACITY, ACTIVE_SJ_STATUS, RUNNING_SJ_STATUS, ETA_DAYS, CANCEL_AFTER_DAYS,
  POSITION_EVERY_MIN, STALE_AFTER_MIN,
} = require('../../utils/tracking.util');
const { Vehicle } = require('../../models/vehicle.model');
const { savePhotos } = require('../../utils/upload.util');

const ACCOUNTS = ['indomaret', 'alfamart', 'mt', 'gt'];
const PENALTY_THRESHOLD = 1000000; // salah kirim (kurang + rusak) di atas Rp1 juta → driver menanggung
const PENALTY_RATE = 0.1;          // 10% dari nilai barang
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
  // SJ yang masih berjalan (On Process / Delayed / Returning) di atas, lalu yang sudah selesai — masing-masing terbaru dulu
  return DeliveryNote.findAll({
    where, include: listInclude(),
    order: [[literal(`CASE WHEN \`delivery_note\`.\`status\` IN (${ACTIVE_SJ_STATUS.map((x) => `'${x}'`).join(',')}) THEN 0 ELSE 1 END`), 'ASC'],
      ['departDate', 'DESC'], ['id', 'DESC'], [{ model: DeliveryStop, as: 'stops' }, 'seq', 'ASC']],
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
// Item yang sudah final (Delivered / Cancelled) tidak diubah statusnya lagi — penting untuk multi-drop
// yang sebagian tujuannya sudah terkirim lalu sisanya batal.
const ITEM_STATUS = { 'Delivered - Short': 'Delivered', Returning: null }; // Returning: item batal sudah diset sendiri
const syncItems = async (note, extra = {}) => {
  const where = { deliveryNoteId: note.id };
  await LeadtimeDelivery.update(
    { trackingStep: note.trackingStep, driverId: note.driverId, originId: note.originId, shipmentNo: note.sjNo, ...extra },
    { where },
  );
  const itemStatus = note.status in ITEM_STATUS ? ITEM_STATUS[note.status] : note.status;
  if (itemStatus) {
    await LeadtimeDelivery.update({ status: itemStatus }, { where: { ...where, status: { [Op.notIn]: ['Delivered', 'Cancelled'] } } });
  }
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
  const eta = addDaysIso(today, ETA_DAYS); // ETA otomatis, sama untuk semua tujuan — tidak bisa diketik admin
  const note = await DeliveryNote.create({
    sjNo: await nextSjNo(), direction: 'outbound', originId: warehouse.id, driverId: driver.id, vehicleId: vehicle.id, vehiclePlate: plate, departDate,
    notes: body.notes ? String(body.notes).trim().slice(0, 500) : null,
  });
  let totalQty = 0;
  for (const [i, s] of checked.entries()) {
    const stop = await DeliveryStop.create({ deliveryNoteId: note.id, seq: i + 1, destinationId: s.dest.id, account: s.dest.account, eta, etaOriginal: eta });
    for (const it of s.items) {
      const p = it._product;
      const qty = parseInt(it.qty);
      totalQty += qty;
      await LeadtimeDelivery.create({
        direction: 'outbound', account: s.dest.account, brandId: p.sub_brand.brandId, subBrandId: p.subBrandId, productId: p.id,
        qtyOrder: qty, tanggalKeluarPabrik: departDate, eta, status: 'On Process',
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
  if (!RUNNING_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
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
  await note.update({ status: 'Cancelled', notes: text.slice(0, 500), stockApplied: false, completedAt: new Date() });
  await syncItems(note);
  await log(note, user, { event: 'cancel', step: note.trackingStep, label: 'Cancelled', note: text + (restored ? ` · ${restored} karton kembali ke stok gudang` : '') });
  return { note: await getFull(note.id), restored };
};

// ══════════════════════ DRIVER ══════════════════════
const toInt = (v) => (v === '' || v === null || v === undefined ? NaN : parseInt(v));
const currentStop = (note) => note.stops.find((s) => s.status === 'pending' || s.status === 'arrived');
// Tujuan saat ini sudah lewat ETA tapi belum check in?
const lateStop = (note, today = isoDay()) => {
  const s = currentStop(note);
  return s && s.status === 'pending' && s.eta < today ? s : null;
};
// Driver wajib menjelaskan keterlambatan di tujuan ini sebelum bisa lanjut
const needsDelayReason = (note) => {
  const s = lateStop(note);
  return !!s && note.trackingStep >= 2 && !(note.logs || []).some((l) => l.event === 'lateReason' && l.stopId === s.id);
};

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
  if (note.status === 'Returning') throw new SJError('SJ ini dibatalkan otomatis — bawa barang kembali, lalu tekan "Returned"', 400);
  if (!RUNNING_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  if (needsDelayReason(note)) throw new SJError(`Sudah lewat ETA (${lateStop(note).eta}) — isi alasan telat dulu`, 409);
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

  // Status setelah langkah ini: masih Delayed kalau tujuan yang dituju sudah lewat ETA & belum check in
  if (!finished && next !== 6) {
    const target = next === 7 ? note.stops.find((s) => s.id !== stop.id && s.status === 'pending') : stop;
    if (target && target.status === 'pending' && target.eta < isoDay()) upd.status = 'Delayed';
  }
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
  // Tiba setelah ETA → item berstatus Delayed (terlambat) di Leadtime, sama seperti data lama
  const stops = await DeliveryStop.findAll({ where: { deliveryNoteId: note.id } });
  const lateIds = stops.filter((s) => s.arrivedAt && isoDay(new Date(s.arrivedAt)) > s.eta).map((s) => s.id);
  if (lateIds.length) await LeadtimeDelivery.update({ status: 'Delayed' }, { where: { deliveryNoteId: note.id, stopId: { [Op.in]: lateIds }, status: 'Delivered' } });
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

// ══════════════════════ TELAT, BATAL OTOMATIS, BARANG BALIK ══════════════════════
const SYSTEM = { id: null, username: 'system' };
const cutoffOf = (note) => addDaysIso(note.departDate, CANCEL_AFTER_DAYS); // mulai tanggal ini SJ dibatalkan otomatis

// Driver menjelaskan kenapa telat di tujuan saat ini (wajib sebelum bisa lanjut langkah berikutnya)
const explainDelay = async (id, driver, body, gps = {}) => {
  const note = await getFull(id);
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!RUNNING_SJ_STATUS.includes(note.status)) throw new SJError(`Surat jalan sudah ${note.status}`, 400);
  const stop = lateStop(note);
  if (!stop) throw new SJError('Belum lewat ETA, tidak perlu alasan telat', 400);
  const reason = String(body.note || '').trim();
  if (!reason) throw new SJError('Alasan telat wajib diisi');
  await note.update({ status: 'Delayed' });
  await syncItems(note);
  await log(note, driver, {
    event: 'lateReason', step: note.trackingStep, stopId: stop.id, label: 'Delay Explained',
    note: `${stop.destination?.name} (ETA ${stop.eta}): ${reason.slice(0, 400)}`, photos: savePhotos(body.photos), ...gps,
  });
  return getFull(note.id);
};

// Batal otomatis. Tujuan yang sudah selesai tetap terkirim; sisanya batal.
//   belum berangkat (tahap < 5) → Cancelled, barang masih di gudang
//   sudah di jalan              → Returning, driver membawa barang balik lalu menekan "Returned"
const autoCancel = async (note, at = new Date()) => {
  const open = note.stops.filter((s) => s.status === 'pending');
  const openIds = open.map((s) => s.id);
  const openItems = note.items.filter((it) => openIds.includes(it.stopId));
  for (const s of open) await s.update({ status: 'cancelled' });
  for (const it of openItems) await it.update({ status: 'Cancelled', qtyReceived: 0 });
  const onRoad = note.trackingStep >= 5;
  const cartons = openItems.reduce((a, x) => a + (onRoad ? (x.qtyLoaded ?? x.qtyOrder) : x.qtyOrder), 0);
  const names = open.map((s) => s.destination?.name).join(', ');
  const why = `Lewat ${CANCEL_AFTER_DAYS} hari sejak berangkat (${note.departDate}) dan belum sampai`;
  if (onRoad) {
    await note.update({ status: 'Returning', autoCancelled: true });
    await syncItems(note);
    await log(note, SYSTEM, {
      event: 'cancel', step: note.trackingStep, label: 'Auto-cancelled — Returning',
      note: `${why} · ${names} batal · ${cartons} karton dibawa balik ke ${note.direction === 'inbound' ? 'pabrik' : 'gudang'}`,
    });
  } else {
    await note.update({ status: 'Cancelled', autoCancelled: true, completedAt: at });
    await syncItems(note);
    if (note.direction === 'outbound') await applyServiceLevel(note.items, at); // customer tidak dapat barang → lose sales
    await log(note, SYSTEM, { event: 'cancel', step: note.trackingStep, label: 'Auto-cancelled', note: `${why} · truk belum berangkat` });
  }
};

// Driver sudah membawa barang kembali → stok Sell Out masuk lagi ke batch asalnya, SJ ditutup
const returnSJ = async (id, driver, body, gps = {}) => {
  const note = await getFull(id);
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (note.status !== 'Returning') throw new SJError('SJ ini tidak sedang dalam perjalanan balik', 400);
  const at = new Date();
  let restored = 0;
  const back = note.items.filter((it) => it.status === 'Cancelled');
  if (note.direction === 'outbound') {
    for (const it of back) {
      const batches = JSON.parse(it.stockBatches || '[]');
      if (!batches.length) continue;
      await repo.restoreStock(it, batches, driver);
      restored += batches.reduce((a, b) => a + b.qty, 0);
      await it.update({ stockApplied: false, stockBatches: null });
    }
  }
  const delivered = note.stops.some((s) => s.status === 'done');
  const where = note.direction === 'inbound' ? 'pabrik' : 'gudang';
  if (delivered) { // multi-drop: sebagian tujuan sudah terkirim → hitung seperti selesai (tidak penuh)
    await finishSJ(note, driver, at);
    await note.update({ status: 'Delivered - Short' });
  } else {
    await note.update({ status: 'Cancelled', completedAt: at, stockApplied: false });
    await syncItems(note);
    if (note.direction === 'outbound') await applyServiceLevel(note.items, at);
  }
  await log(note, driver, {
    event: 'step', step: note.trackingStep, label: `Returned to ${note.direction === 'inbound' ? 'factory' : 'warehouse'}`,
    note: [`Barang kembali ke ${where}`, restored ? `${restored} karton masuk lagi ke stok` : null, String(body.note || '').trim() || null].filter(Boolean).join(' · '),
    photos: savePhotos(body.photos), ...gps,
  });
  return getFull(note.id);
};

// Dijalankan server saat nyala & tiap 10 menit
const sweepOverdue = async (now = new Date()) => {
  const today = isoDay(now);
  const notes = await DeliveryNote.findAll({ where: { status: { [Op.in]: RUNNING_SJ_STATUS } }, include: fullInclude(), order: fullOrder });
  let delayed = 0; let cancelled = 0;
  for (const n of notes) {
    const stop = currentStop(n);
    if (!stop || stop.status === 'arrived') continue; // sudah check in → selesaikan normal walau lewat batas
    if (today >= cutoffOf(n)) { await autoCancel(n, now); cancelled += 1; continue; }
    if (stop.eta < today && !n.logs.some((l) => l.event === 'late' && l.stopId === stop.id)) {
      await n.update({ status: 'Delayed' });
      await syncItems(n);
      await log(n, SYSTEM, {
        event: 'late', step: n.trackingStep, stopId: stop.id, label: 'Past ETA',
        note: `${stop.destination?.name}: ETA ${stop.eta} terlewat · driver wajib isi alasan · batal otomatis ${cutoffOf(n)}`,
      });
      delayed += 1;
    }
  }
  return { delayed, cancelled };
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
  // Selesai + yang dibatalkan sistem karena lewat batas hari (keduanya dihitung pada tanggal ditutup)
  const where = {
    driverId: { [Op.ne]: null },
    [Op.or]: [{ status: { [Op.in]: DONE_STATUS } }, { status: 'Cancelled', autoCancelled: true }],
  };
  if (driverId) where.driverId = parseInt(driverId);
  if (from || to) {
    where.completedAt = {};
    if (from) where.completedAt[Op.gte] = new Date(`${from}T00:00:00`);
    if (to) where.completedAt[Op.lte] = new Date(`${to}T23:59:59`);
  }
  const [notes, drivers, active] = await Promise.all([
    DeliveryNote.findAll({
      where,
      attributes: ['id', 'driverId', 'direction', 'status', 'fmStatus', 'autoCancelled', 'lossValue', 'penalty', 'completedAt'],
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
    driverId: d.id, username: d.username, trips: 0, sellIn: 0, sellOut: 0, onTime: 0, late: 0, fmExcused: 0, autoCancelled: 0,
    ordered: 0, received: 0, short: 0, damaged: 0, lossValue: 0, penalty: 0, penaltyCount: 0,
    activeSJ: 0, waitingSJ: 0, fmPending: 0, fillSum: 0, fillCount: 0, lateFromPartial: 0,
  });
  const byId = new Map(drivers.map((d) => [d.id, blank(d)]));
  for (const n of notes) {
    const k = byId.get(n.driverId);
    if (!k) continue;
    const fm = n.fmStatus === 'approved';
    if (n.autoCancelled && !fm) k.autoCancelled += 1;
    if (n.status === 'Cancelled') { if (fm) k.fmExcused += 1; continue; } // batal total: tidak ada barang terkirim
    k.trips += 1;
    if (n.autoCancelled && !fm) k.lateFromPartial += 1; // multi-drop: sebagian terkirim, sisanya batal otomatis
    k[n.direction === 'inbound' ? 'sellIn' : 'sellOut'] += 1;
    const late = n.stops.some((s) => !s.arrivedAt || isoDay(new Date(s.arrivedAt)) > (s.etaOriginal || s.eta));
    if (fm) k.fmExcused += 1;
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
    // Batal otomatis (tanpa force majeure) ikut menurunkan on-time %.
    // Yang sebagian tujuannya sudah terkirim sudah terhitung "late" di atas → jangan dihitung dua kali.
    const fullyCancelled = k.autoCancelled - k.lateFromPartial;
    const counted = k.onTime + k.late + fullyCancelled;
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
// ══════════════════════ LIVE MAP ══════════════════════
// Truk "bergerak" = sedang On the Way (tahap 5) atau Returning (batal otomatis, membawa barang balik).
// Hanya saat bergerak HP driver mengirim lokasi; di asal / di toko posisinya = titik lokasi itu.
const isMoving = (n) => n.status === 'Returning' || (RUNNING_SJ_STATUS.includes(n.status) && n.trackingStep === 5);
const pointOf = (loc) => (loc && loc.latitude != null && loc.longitude != null ? { lat: Number(loc.latitude), lng: Number(loc.longitude) } : null);
const LOC_ATTR = ['id', 'name', 'type', 'account', 'city', 'address', 'latitude', 'longitude'];

const recordPosition = async (id, driver, gps = {}) => {
  if (gps.latitude == null) throw new SJError('Lokasi GPS tidak valid');
  const note = await DeliveryNote.findByPk(id, { attributes: ['id', 'driverId', 'status', 'trackingStep'] });
  if (!note || note.driverId !== driver.id) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (!isMoving(note)) return { saved: false, reason: 'Lokasi hanya dikirim selama truk di jalan' };
  const last = await TruckPosition.findOne({ where: { deliveryNoteId: note.id }, order: [['recordedAt', 'DESC']] });
  if (last && Date.now() - new Date(last.recordedAt).getTime() < 60 * 1000) return { saved: false, reason: 'Baru saja dikirim' };
  await TruckPosition.create({ deliveryNoteId: note.id, latitude: gps.latitude, longitude: gps.longitude, accuracy: gps.accuracy ?? null, recordedAt: new Date() });
  return { saved: true, nextInMin: POSITION_EVERY_MIN };
};

const liveMap = async () => {
  const notes = await DeliveryNote.findAll({
    where: { status: { [Op.in]: ACTIVE_SJ_STATUS } },
    attributes: ['id', 'sjNo', 'direction', 'status', 'trackingStep', 'fmStatus', 'departDate', 'vehiclePlate', 'originId', 'driverId', 'vehicleId'],
    include: [
      { model: Location, as: 'origin', attributes: LOC_ATTR, paranoid: false },
      { model: User, as: 'driver', attributes: ['id', 'username'] },
      { model: Vehicle, as: 'vehicle', attributes: ['id', 'type', 'plate'] },
      { model: DeliveryStop, as: 'stops', attributes: ['id', 'seq', 'status', 'eta', 'arrivedAt', 'doneAt'],
        include: [{ model: Location, as: 'destination', attributes: LOC_ATTR, paranoid: false }] },
    ],
    order: [['id', 'ASC'], [{ model: DeliveryStop, as: 'stops' }, 'seq', 'ASC']],
  });
  const ids = notes.map((n) => n.id);
  const [positions, gpsLogs, locations] = await Promise.all([
    ids.length ? TruckPosition.findAll({ where: { deliveryNoteId: { [Op.in]: ids } }, order: [['recordedAt', 'ASC']], raw: true }) : [],
    ids.length ? DeliveryLog.findAll({ where: { deliveryNoteId: { [Op.in]: ids }, latitude: { [Op.ne]: null } }, attributes: ['deliveryNoteId', 'latitude', 'longitude', 'createdAt'], raw: true }) : [],
    Location.findAll({ where: { latitude: { [Op.ne]: null } }, attributes: LOC_ATTR, order: [['type', 'ASC'], ['name', 'ASC']] }),
  ]);
  const now = Date.now();
  const data = notes.map((n) => {
    const trail = [
      ...positions.filter((p) => p.deliveryNoteId === n.id).map((p) => ({ lat: Number(p.latitude), lng: Number(p.longitude), at: p.recordedAt })),
      ...gpsLogs.filter((l) => l.deliveryNoteId === n.id).map((l) => ({ lat: Number(l.latitude), lng: Number(l.longitude), at: l.createdAt })),
    ].sort((a, b) => new Date(a.at) - new Date(b.at));
    const cur = currentStop(n);
    const lastDone = [...n.stops].reverse().find((s) => s.status === 'done');
    let position = null;
    if (!isMoving(n) && n.trackingStep <= 4) position = { ...pointOf(n.origin), source: 'origin' };            // belum berangkat
    else if (!isMoving(n) && cur?.status === 'arrived') position = { ...pointOf(cur.destination), source: 'stop' }; // sedang di toko
    else if (trail.length) { const p = trail[trail.length - 1]; position = { lat: p.lat, lng: p.lng, at: new Date(p.at).toISOString(), source: 'gps' }; }
    else position = { ...pointOf(lastDone?.destination || n.origin), source: 'estimate' };                    // belum ada kiriman GPS
    if (position.lat == null) position = null;
    else if (position.at) {
      position.ageMin = Math.max(0, Math.round((now - new Date(position.at).getTime()) / 60000));
      position.stale = isMoving(n) && position.ageMin > STALE_AFTER_MIN;
    }
    const targetLoc = n.status === 'Returning' ? n.origin : cur?.destination;
    return {
      id: n.id, sjNo: n.sjNo, direction: n.direction, status: n.status, trackingStep: n.trackingStep, stepLabel: stepLabel(n.trackingStep),
      fmStatus: n.fmStatus, departDate: n.departDate, moving: isMoving(n), late: !!lateStop(n),
      driver: n.driver ? { id: n.driver.id, username: n.driver.username } : null,
      vehicle: { type: n.vehicle?.type || null, plate: n.vehicle?.plate || n.vehiclePlate },
      vehiclePlate: n.vehicle?.plate || n.vehiclePlate,
      origin: n.origin ? { id: n.origin.id, name: n.origin.name, ...pointOf(n.origin) } : null,
      stops: n.stops.map((s) => ({ id: s.id, seq: s.seq, status: s.status, eta: s.eta,
        destination: s.destination ? { id: s.destination.id, name: s.destination.name, city: s.destination.city, ...pointOf(s.destination) } : null })),
      target: targetLoc ? { name: targetLoc.name, ...pointOf(targetLoc) } : null,
      position,
      trail: trail.slice(-200).map((p) => [p.lat, p.lng]),
    };
  });
  return { notes: data, locations, everyMin: POSITION_EVERY_MIN, staleAfterMin: STALE_AFTER_MIN };
};

// Aktif: semua SJ yang masih berjalan (termasuk Returning).
// History: yang sudah selesai / batal, terbaru SELESAI di atas, per halaman (limit) — total dikirim terpisah supaya angka di tab tetap benar.
const HISTORY_STATUS = ['Delivered', 'Delivered - Short', 'Cancelled'];
const HISTORY_ORDER = [['completedAt', 'DESC'], ['departDate', 'DESC'], ['id', 'DESC']];
const driverList = async (driverId, scope, limit = 30) => {
  const history = scope === 'history';
  const where = { driverId, status: { [Op.in]: history ? HISTORY_STATUS : ACTIVE_SJ_STATUS } };
  if (history) {
    const ids = await DeliveryNote.findAll({ where, attributes: ['id'], order: HISTORY_ORDER, limit, raw: true });
    where.id = { [Op.in]: ids.map((x) => x.id) };
  }
  return DeliveryNote.findAll({
    where, include: fullInclude(),
    order: history ? [...HISTORY_ORDER, ...fullOrder] : [['departDate', 'ASC'], ['id', 'ASC'], ...fullOrder],
  });
};
const driverHistoryTotal = (driverId) => DeliveryNote.count({ where: { driverId, status: { [Op.in]: HISTORY_STATUS } } });

module.exports = {
  SJError, getFull, list, driversWithLoad, heldSJOf, sellInCapacity, pickVehicle, nextSjNo, attachSellIn, detachItem, createSellOut, assignDriver, cancelSJ,
  advance, finishSJ, reportIssue, driverList, driverHistoryTotal, syncItems, requestFM, decideFM, driverKpi, applyServiceLevel,
  explainDelay, returnSJ, sweepOverdue, autoCancel, needsDelayReason, cutoffOf, recordPosition, liveMap, isMoving,
  PENALTY_THRESHOLD, PENALTY_RATE,
};