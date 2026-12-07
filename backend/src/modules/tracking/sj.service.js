/**
 * sj.service.js — logika SURAT JALAN (SJ)
 *
 *   attachSellIn / detachItem : pesanan Leadtime (Sell In) otomatis masuk SJ — digabung per pabrik + tanggal keluar + ETA,
 *                               maks. TRUCK_CAPACITY karton per truk (lebih → SJ baru = truk baru)
 *   createSellOut             : admin membuat SJ Sell Out: driver, truk, beberapa tujuan (multi-drop), banyak SKU per tujuan
 *   assignDriver / cancelSJ   : admin memilih driver (sebelum diterima) / membatalkan SJ
 *   advance / reportIssue     : alur driver per tahap (lihat utils/tracking.util.js)
 *
 * Item SKU = baris leadtime_deliveries (deliveryNoteId + stopId). Status & tahap item selalu disamakan dengan SJ-nya,
 * jadi tab Leadtime, Dashboard, Service Level, dan Kartu Stok tetap membaca per SKU.
 */
const { Op } = require('sequelize');
const User = require('../../models/user.model');
const { LeadtimeDelivery } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { Location } = require('../../models/tracking.model');
const { DeliveryNote, DeliveryStop, DeliveryLog } = require('../../models/deliveryNote.model');
const repo = require('../detail/detail.repository');
const { getPriceForDate } = require('../../utils/productPrice.util');
const { stepLabel, LAST_STEP, TRUCK_CAPACITY, ACTIVE_SJ_STATUS } = require('../../utils/tracking.util');
const { savePhotos } = require('../../utils/upload.util');

const ACCOUNTS = ['indomaret', 'alfamart', 'mt', 'gt'];
const PENALTY_THRESHOLD = 1000000; // salah kirim (kurang + rusak) di atas Rp1 juta → driver menanggung
const PENALTY_RATE = 0.1;          // 10% dari nilai barang

const pad = (n, w = 2) => String(n).padStart(w, '0');
const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
class SJError extends Error { constructor(message, code = 422) { super(message); this.code = code; } }

// ── data lengkap 1 SJ (detail, halaman driver)
const fullInclude = () => [
  { model: Location, as: 'origin', paranoid: false },
  { model: User, as: 'driver', attributes: ['id', 'username'] },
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

const attachSellIn = async (item, user = null) => {
  if (item.direction === 'outbound' || item.deliveryNoteId || item.status !== 'On Process') return null;
  const [factory, warehouse] = await Promise.all([defaultLocation('factory'), defaultLocation('warehouse')]);
  if (!factory || !warehouse) return null; // belum ada lokasi → belum bisa dibuat SJ
  const departDate = item.tanggalKeluarPabrik || isoDay();

  // SJ yang belum diterima driver, dari pabrik & tanggal & ETA yang sama, dan masih muat
  const candidates = await DeliveryNote.findAll({
    where: { direction: 'inbound', trackingStep: 1, status: 'On Process', originId: factory.id, departDate },
    include: [{ model: DeliveryStop, as: 'stops', where: { eta: item.eta } }, { model: LeadtimeDelivery, as: 'items', attributes: ['qtyOrder'] }],
  });
  let note = candidates.find((n) => n.items.reduce((a, x) => a + x.qtyOrder, 0) + item.qtyOrder <= TRUCK_CAPACITY);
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

// ══════════════════════ SELL OUT — dibuat admin ══════════════════════
// body: { driverId, vehiclePlate, notes, stops: [{ destinationId, eta, items: [{ productId, qty }] }] }
const createSellOut = async (body, user) => {
  const errors = {};
  const driver = body.driverId ? await User.findByPk(body.driverId) : null;
  if (!driver || driver.role !== 'driver') errors.driverId = 'Driver wajib dipilih';
  const plate = String(body.vehiclePlate || '').trim().toUpperCase();
  if (!plate) errors.vehiclePlate = 'No. polisi truk wajib diisi';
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

  // Stok bebas per SKU (stok gudang − yang sudah dipesan SJ lain yang belum berangkat) harus cukup
  for (const { product, qty } of Object.values(perProduct)) {
    const info = await repo.stockInfo(product.id);
    if (info.free < qty) throw new SJError(`Stok ${product.name} tidak cukup: diminta ${qty}, sisa bebas ${info.free} karton`);
  }

  const departDate = today;
  const note = await DeliveryNote.create({
    sjNo: await nextSjNo(), direction: 'outbound', originId: warehouse.id, driverId: driver.id, vehiclePlate: plate, departDate,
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
    note: `${Object.keys(perProduct).length} SKU · ${checked.length} tujuan · driver ${driver.username} · ${plate}`,
  });
  return getFull(note.id);
};

// ══════════════════════ ADMIN ══════════════════════
const assignDriver = async (id, body, user) => {
  const note = await DeliveryNote.findByPk(id);
  if (!note) throw new SJError('Surat jalan tidak ditemukan', 404);
  if (note.trackingStep > 1 || !ACTIVE_SJ_STATUS.includes(note.status)) throw new SJError('Driver hanya bisa diganti sebelum SJ diterima driver');
  const driver = body.driverId ? await User.findByPk(body.driverId) : null;
  if (!driver || driver.role !== 'driver') throw new SJError('Driver wajib dipilih');
  const plate = String(body.vehiclePlate || '').trim().toUpperCase();
  if (!plate) throw new SJError('No. polisi truk wajib diisi');
  const changed = note.driverId && note.driverId !== driver.id;
  await note.update({ driverId: driver.id, vehiclePlate: plate });
  await syncItems(note);
  await log(note, user, { event: 'admin', step: note.trackingStep, label: changed ? 'Driver Changed' : 'Driver Assigned', note: `${driver.username} · ${plate}` });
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

// SJ milik driver: active = belum selesai (termasuk yang menunggu diterima), history = selesai / batal
const driverList = async (driverId, scope) => (await DeliveryNote.findAll({
  where: {
    driverId,
    status: scope === 'history' ? { [Op.in]: ['Delivered', 'Delivered - Short', 'Cancelled'] } : { [Op.in]: ACTIVE_SJ_STATUS },
  },
  include: fullInclude(),
  order: [['departDate', scope === 'history' ? 'DESC' : 'ASC'], ['id', 'ASC'], ...fullOrder],
})).slice(0, scope === 'history' ? 30 : undefined);

module.exports = {
  SJError, getFull, list, nextSjNo, attachSellIn, detachItem, createSellOut, assignDriver, cancelSJ,
  advance, finishSJ, reportIssue, driverList, syncItems, PENALTY_THRESHOLD, PENALTY_RATE,
};
