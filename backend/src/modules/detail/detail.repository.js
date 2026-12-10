/**
 * detail.repository.js
 * Layer akses database — semua query support filter 'account'.
 * Stock Distributor: create/update/delete auto-sync kedua account.
 * Leadtime: auto-add Stock Distributor saat status = 'Delivered' (sekali saja, ditandai stockApplied).
 *   Pengiriman dengan driver (Order Tracking) menambah stok sebesar qty diterima baik.
 * Harga per karton mengikuti harga tahunan produk (lihat utils/productPrice.util.js).
 * Setiap perubahan stok dicatat ke Kartu Stok (models/stockMovement.model.js) lewat recordMovement().
 */
const { LeadtimeDelivery, ServiceLevelPerformance, StockDistributor, Forecast } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { fn, col, Op } = require('sequelize');
const { getPriceForDate, applyYearPrice } = require('../../utils/productPrice.util');
const { Location } = require('../../models/tracking.model');
const User = require('../../models/user.model');
const StockMovement = require('../../models/stockMovement.model');
const { DeliveryNote } = require('../../models/deliveryNote.model');
// sj.service memakai repository ini juga → di-require saat dipakai (hindari require melingkar)
const sjService = () => require('../tracking/sj.service');

const includeBrand    = { model: Brand,    attributes: ['id', 'name'] };
const includeSubBrand = { model: SubBrand, attributes: ['id', 'name'] };
const includeProduct  = { model: Product,  attributes: ['id', 'name', 'hargaPerCarton', 'qtyPerCarton'] };
// Daftar untuk tabel: objek biasa (raw) tanpa dibungkus model Sequelize → ±3x lebih cepat untuk ribuan baris.
// nest: true supaya relasi tetap berbentuk { brand: {...}, product: {...} } seperti sebelumnya.
const LIST = { raw: true, nest: true };

// Harga per karton sesuai tahun dari tanggal data (kosong = tahun ini)
const getHarga = async (productId, date) => getPriceForDate(productId, date);

// Semua channel penjualan. Stock Distributor = stok gudang distributor, jadi SAMA untuk semua channel:
// tiap batch disimpan salinannya per channel, dan yang ditampilkan selalu salinan STOCK_SOURCE.
const ALL_ACCOUNTS = ['indomaret', 'alfamart', 'mt', 'gt'];
const STOCK_SOURCE = 'indomaret';

// ── KARTU STOK: catat 1 perubahan stok. Dipanggil SETELAH stok berubah, supaya `balance` = sisa terbaru.
//   ctx: { user, reference, leadtimeId, deliveryNoteId, note, at }  (at = waktu kejadian, dipakai seed)
const recordMovement = async ({ productId, expiredDate = null, type, qty, source }, ctx = {}) => {
  const n = parseInt(qty) || 0;
  if (n <= 0) return;
  const balance = (await StockDistributor.sum('stockQuantity', { where: { productId, account: STOCK_SOURCE } })) || 0;
  await StockMovement.create({
    productId, expiredDate, type, qty: n, balance, source,
    reference: ctx.reference || null, leadtimeId: ctx.leadtimeId || null, deliveryNoteId: ctx.deliveryNoteId || null,
    note: ctx.note ? String(ctx.note).slice(0, 250) : null,
    userId: ctx.user?.id ?? null, username: ctx.user?.username ?? 'system',
    ...(ctx.at ? { createdAt: ctx.at, updatedAt: ctx.at } : {}),
  });
};

// ── HELPER: Auto-add Stock Distributor (semua channel)
// Stok dicatat PER BATCH: kuncinya produk + expire date.
//   - expire date sama dengan batch yang sudah ada → qty ditambahkan ke batch itu
//   - expire date beda                              → jadi batch (baris) baru
// Expire date default: 24 bulan dari tanggal barang masuk (ETA), bisa diubah lewat Edit
const plus24Months = (dateStr) => {
  const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  d.setMonth(d.getMonth() + 24);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const autoCreateSD = async (data, qty) => {
  const harga = await getHarga(data.productId, data.eta);
  const qtyAdd = parseInt(qty ?? data.qtyOrder) || 0;
  if (qtyAdd <= 0) return;

  const expiredDate = plus24Months(data.eta);
  for (const acc of ALL_ACCOUNTS) {
    const existing = await StockDistributor.findOne({
      where: { productId: data.productId, expiredDate, account: acc },
    });

    if (existing) {
      const newQty = (parseInt(existing.stockQuantity) || 0) + qtyAdd;
      await existing.update({
        stockQuantity: newQty,
        totalValue: newQty * harga,
        lastUpdated: new Date(),
      });
    } else {
      await StockDistributor.create({
        brandId: data.brandId,
        subBrandId: data.subBrandId,
        productId: data.productId,
        stockQuantity: qtyAdd,
        avgL3m: 0,
        totalValue: qtyAdd * harga,
        periodDate: data.eta || new Date().toISOString().split('T')[0],
        expiredDate,
        account: acc,
      });
    }
  }
};

// ── LEADTIME DELIVERY (auto-add SD on Delivered)
// Data tracking ikut dikirim: lokasi asal/tujuan (termasuk yang sudah dihapus) & nama driver
const includeTracking = [
  { model: Location, as: 'origin', paranoid: false, attributes: ['id', 'name', 'type', 'address', 'city', 'pic', 'phone'] },
  { model: Location, as: 'destination', paranoid: false, attributes: ['id', 'name', 'type', 'address', 'city', 'pic', 'phone'] },
  { model: User, as: 'driver', attributes: ['id', 'username'] },
  { model: DeliveryNote, as: 'deliveryNote', attributes: ['id', 'sjNo', 'trackingStep', 'status', 'vehiclePlate'] },
];

const findAllLeadtime = async ({ brandId, subBrandId, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (account)    where.account    = account;
  // Tab Leadtime = barang masuk dari pabrik. Pengiriman ke customer (outbound) hanya di Order Tracking.
  where.direction = 'inbound';
  const rows = await LeadtimeDelivery.findAll({ where, include: [includeBrand, includeSubBrand, includeProduct, ...includeTracking], order: [['tanggalKeluarPabrik', 'DESC'], ['id', 'DESC']], ...LIST });
  for (const r of rows) { // raw: relasi kosong jadi { id: null, ... } → kembalikan ke null; boolean SQLite 0/1 → true/false
    for (const k of ['origin', 'destination', 'driver', 'deliveryNote']) if (r[k] && r[k].id == null) r[k] = null;
    r.stockApplied = !!r.stockApplied;
  }
  return rows;
};

// Kolom tracking/surat jalan TIDAK diisi lewat form Leadtime — semuanya diatur di Order Tracking (Surat Jalan)
const TRACKING_KEYS = ['originId', 'destinationId', 'driverId', 'trackingStep', 'qtyLoaded', 'qtyReceived', 'qtyDamaged', 'qtyShort',
  'shipmentNo', 'stockApplied', 'stockBatches', 'receivedBy', 'deliveryNoteId', 'stopId', 'direction'];
const cleanTracking = (data) => {
  const out = { ...data };
  for (const k of TRACKING_KEYS) delete out[k];
  return out;
};

// Tambah stok sekali saja: qty diterima baik (kalau lewat tracking) atau qty order. Hanya inbound.
const applyStock = async (record, user = null) => {
  if (record.stockApplied || record.direction === 'outbound' || record.status === 'Cancelled') return;
  const qty = record.qtyReceived ?? record.qtyOrder;
  if (!(qty > 0)) return;
  await autoCreateSD(record.toJSON(), qty);
  await record.update({ stockApplied: true });
  await recordMovement(
    { productId: record.productId, expiredDate: plus24Months(record.eta), type: 'in', qty, source: 'inbound' },
    { user, leadtimeId: record.id, deliveryNoteId: record.deliveryNoteId, reference: record.shipmentNo || `Leadtime #${record.id}`,
      note: record.deliveryNoteId ? 'Sell In received at warehouse' : 'Leadtime set to Delivered' },
  );
};

// Leadtime = pesanan Sell In per SKU. Pesanan baru selalu "On Process" → otomatis masuk Surat Jalan Sell In
// (digabung per pabrik + tanggal keluar + ETA, maks. TRUCK_CAPACITY karton per truk).
// Status Delivered / Delayed hanya datang dari alur surat jalan (driver), bukan diketik admin → stok tidak bisa
// masuk tanpa truk. Admin hanya bisa membatalkan (Cancelled) atau mengaktifkan lagi (On Process).
const ADMIN_STATUS = ['On Process', 'Cancelled'];
const FINISHED = ['Delivered', 'Delivered - Short', 'Delayed'];
// 1 pesanan maksimal sebesar truk terbesar di Master Trucks
const checkQty = async (qty) => {
  const max = await sjService().sellInCapacity();
  if (parseInt(qty) > max) throw new Error(`Maksimal ${max} karton per pesanan (truk terbesar yang terdaftar). Pecah jadi beberapa pesanan`);
};

// Pesanan hanya untuk HARI INI: tanggal keluar pabrik = hari ini, ETA = hari ini + ETA_DAYS (tidak bisa diketik)
const autoDates = () => {
  const { ETA_DAYS } = require('../../utils/tracking.util');
  const eta = new Date(); eta.setDate(eta.getDate() + ETA_DAYS);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { tanggalKeluarPabrik: todayIso(), eta: iso(eta) };
};

const createLeadtime = async (input, user) => {
  const data = { ...cleanTracking(input), ...autoDates() };
  await checkQty(data.qtyOrder);
  data.status = 'On Process';
  const record = await LeadtimeDelivery.create(data);
  await sjService().attachSellIn(record, user);
  return record;
};

// SKU yang sudah ada di SJ yang berjalan (sudah diterima driver) tidak boleh diubah dari tab Leadtime
const lockedBySJ = async (r) => {
  if (!r.deliveryNoteId) return null;
  const sj = await DeliveryNote.findByPk(r.deliveryNoteId);
  return sj && sj.trackingStep >= 2 ? sj : null;
};

const updateLeadtime = async (id, input, user) => {
  const r = await LeadtimeDelivery.findByPk(id);
  if (!r) return null;
  const locked = await lockedBySJ(r);
  if (locked) {
    // hanya catatan yang boleh diubah
    await r.update({ notes: input.notes ?? r.notes });
    if (['qtyOrder', 'eta', 'tanggalKeluarPabrik', 'status', 'productId'].some((k) => input[k] !== undefined && String(input[k]) !== String(r[k]))) {
      throw new Error(`SKU ini sudah di surat jalan ${locked.sjNo} yang sedang berjalan — ubah lewat Order Tracking`);
    }
    return r;
  }
  const data = cleanTracking(input);
  // Pesanan yang sudah tiba: stok sudah masuk → hanya catatan yang boleh diubah
  if (FINISHED.includes(r.status)) {
    if (['qtyOrder', 'eta', 'tanggalKeluarPabrik', 'status', 'productId'].some((k) => data[k] !== undefined && String(data[k]) !== String(r[k]))) {
      throw new Error(`Pesanan ini sudah ${r.status} dan stoknya sudah tercatat — hanya catatan yang bisa diubah`);
    }
    await r.update({ notes: data.notes ?? r.notes });
    return r;
  }
  delete data.tanggalKeluarPabrik; delete data.eta; // tanggal pesanan & ETA dikunci sejak dibuat
  // Pesanan batal diaktifkan lagi = pesanan baru hari ini → tanggal & ETA dihitung ulang
  if (data.status === 'On Process' && r.status === 'Cancelled') Object.assign(data, autoDates());
  if (data.status !== undefined && !ADMIN_STATUS.includes(data.status)) {
    throw new Error('Status Delivered / Delayed diisi otomatis dari surat jalan (driver). Admin hanya bisa On Process atau Cancelled');
  }
  await checkQty(data.qtyOrder ?? r.qtyOrder);
  if (r.deliveryNoteId) await sjService().detachItem(r); // SJ belum diterima driver → susun ulang
  await r.update(data);
  if (r.status === 'On Process') await sjService().attachSellIn(r, user);
  return r;
};

const deleteLeadtime = async (id) => {
  const r = await LeadtimeDelivery.findByPk(id);
  if (!r) return 0;
  const locked = await lockedBySJ(r);
  if (locked) throw new Error(`SKU ini sudah di surat jalan ${locked.sjNo} yang sedang berjalan — batalkan lewat Order Tracking`);
  if (r.deliveryNoteId) await sjService().detachItem(r);
  return LeadtimeDelivery.destroy({ where: { id } });
};

// ── SERVICE LEVEL PERFORMANCE
const findAllServiceLevel = async ({ brandId, subBrandId, periodDate, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (periodDate) where.periodDate = periodDate;
  if (account)    where.account    = account;
  const rows = await ServiceLevelPerformance.findAll({ where, include: [includeBrand, includeSubBrand, includeProduct], order: [['createdAt', 'DESC']], ...LIST });
  return applyYearPrice(rows); // harga per karton = harga tahun dari kolom Date
};
const getTotalSalesPerBrand = async () => {
  return ServiceLevelPerformance.findAll({
    attributes: ['brandId', [fn('SUM', col('totalSales')), 'totalSales'], [fn('SUM', col('salesQuantity')), 'totalQty']],
    include: [includeBrand],
    group: ['brandId'],
    order: [[fn('SUM', col('totalSales')), 'DESC']]
  });
};
const calcServiceLevel = (data) => {
  const total  = parseInt(data.totalSales) || 0;
  const actual = parseInt(data.actualSales) || 0;
  return { ...data, loseSales: total - actual, performance: total > 0 ? parseFloat(((actual / total) * 100).toFixed(2)) : 0 };
};
const createServiceLevel = async (data) => { return ServiceLevelPerformance.create(calcServiceLevel(data)); };
const updateServiceLevel = async (id, data) => { const r = await ServiceLevelPerformance.findByPk(id); if (r) { await r.update(calcServiceLevel(data)); } return r; };
const deleteServiceLevel  = async (id) => ServiceLevelPerformance.destroy({ where: { id } });

// ── STOCK DISTRIBUTOR (per batch, auto-sync semua channel)
// 1 baris = 1 batch = produk + expire date. Semua channel punya salinan batch yang sama.
const otherAccountsOf = (acc) => ({ [Op.in]: ALL_ACCOUNTS.filter((a) => a !== acc) });

const findAllStockDistributor = async ({ brandId, subBrandId, periodDate, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (periodDate) where.periodDate = periodDate;
  // Stok sama untuk semua channel → selalu baca salinan STOCK_SOURCE (data lama yang
  // belum punya salinan Modern Trade / General Trade tetap tampil)
  if (account)    where.account    = STOCK_SOURCE;
  // FEFO (First Expired, First Out): batch yang expire paling dekat tampil paling atas
  const rows = await StockDistributor.findAll({
    where,
    include: [includeBrand, includeSubBrand, includeProduct],
    order: [['expiredDate', 'ASC'], ['id', 'ASC']], ...LIST,
  });
  return applyYearPrice(rows);
};

// ctx diisi kalau penambahan ini perlu dicatat ke Kartu Stok (input admin)
const createStockDistributor = async (data, ctx = null) => {
  if (!data.periodDate) data.periodDate = new Date().toISOString().split('T')[0]; // tanggal input
  const qty = parseInt(data.stockQuantity) || 0;

  // Produk + expire date sudah ada → tambahkan ke batch itu (kedua account)
  const existing = await StockDistributor.findOne({
    where: { productId: data.productId, expiredDate: data.expiredDate, account: STOCK_SOURCE },
  });
  if (existing) {
    const harga = await getHarga(existing.productId, existing.periodDate);
    const newQty = (parseInt(existing.stockQuantity) || 0) + qty;
    const changes = { stockQuantity: newQty, totalValue: newQty * harga, lastUpdated: new Date() };
    await StockDistributor.update(changes, { where: { productId: data.productId, expiredDate: data.expiredDate } });
    await existing.reload();
    if (ctx) await recordMovement({ productId: data.productId, expiredDate: data.expiredDate, type: 'in', qty, source: 'manual_add' }, ctx);
    return { ...existing.toJSON(), merged: true };
  }

  const harga = await getHarga(data.productId, data.periodDate);
  data.totalValue = qty * harga;
  const source = await StockDistributor.create({ ...data, account: STOCK_SOURCE });
  await StockDistributor.bulkCreate(
    ALL_ACCOUNTS.filter((a) => a !== STOCK_SOURCE).map((account) => ({ ...data, account }))
  );
  if (ctx) await recordMovement({ productId: data.productId, expiredDate: data.expiredDate, type: 'in', qty, source: 'manual_add' }, ctx);
  return source;
};

const updateStockDistributor = async (id, data, ctx = {}) => {
  const r = await StockDistributor.findByPk(id);
  if (!r) return null;
  const oldQty = parseInt(r.stockQuantity) || 0;
  const old = { productId: r.productId, expiredDate: r.expiredDate }; // kunci batch sebelum diubah
  const productId = data.productId || r.productId;
  const expiredDate = data.expiredDate || r.expiredDate;

  // Tidak boleh jadi kembar dengan batch lain (produk + expire date sama)
  if (Number(productId) !== Number(old.productId) || expiredDate !== old.expiredDate) {
    const clash = await StockDistributor.findOne({ where: { productId, expiredDate, account: r.account } });
    if (clash && clash.id !== r.id) {
      throw new Error('Batch dengan expire date ini sudah ada untuk produk tersebut');
    }
  }

  const harga = await getHarga(productId, r.periodDate);
  data.totalValue = (parseInt(data.stockQuantity ?? r.stockQuantity) || 0) * harga;
  await r.update(data);

  // Sync ke salinan batch yang sama di channel lain (tanpa overwrite account)
  const { account, ...syncData } = data;
  const copies = await StockDistributor.findAll({
    where: { ...old, account: otherAccountsOf(r.account) }
  });
  for (const copy of copies) await copy.update(syncData);

  // Kartu Stok: catat selisih qty (ganti expire date saja → tidak ada perubahan jumlah)
  const diff = (parseInt(r.stockQuantity) || 0) - oldQty;
  if (diff !== 0) {
    await recordMovement({ productId: r.productId, expiredDate: r.expiredDate, type: diff > 0 ? 'in' : 'out', qty: Math.abs(diff), source: 'manual_edit' }, ctx);
  }
  return r;
};

const deleteStockDistributor = async (id, ctx = {}) => {
  const r = await StockDistributor.findByPk(id);
  if (!r) return 0;
  await StockDistributor.destroy({
    where: { productId: r.productId, expiredDate: r.expiredDate, account: otherAccountsOf(r.account) }
  });
  const n = await StockDistributor.destroy({ where: { id } });
  await recordMovement({ productId: r.productId, expiredDate: r.expiredDate, type: 'out', qty: r.stockQuantity, source: 'manual_delete' }, ctx);
  return n;
};

// ── STOK UNTUK PENGIRIMAN OUTBOUND (gudang → customer)
// Batch yang sudah expired (tanggal expired ≤ hari ini) tidak dihitung tersedia & tidak boleh dikirim
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const notExpired = () => ({ [Op.or]: [{ expiredDate: null }, { expiredDate: { [Op.gt]: todayIso() } }] });

const sumStock = async (productId) =>
  (await StockDistributor.sum('stockQuantity', { where: { productId, account: STOCK_SOURCE, ...notExpired() } })) || 0;

// Qty yang sudah "dipesan" pengiriman outbound lain yang belum dimuat (stok belum dikurangi)
const reservedStock = async (productId, excludeId = null) => {
  const where = { productId, direction: 'outbound', stockApplied: false, status: { [Op.in]: ['On Process', 'Delayed'] } };
  if (excludeId) where.id = { [Op.ne]: excludeId };
  return (await LeadtimeDelivery.sum('qtyOrder', { where })) || 0;
};

const stockInfo = async (productId, excludeId) => {
  const available = await sumStock(productId);
  const reserved = await reservedStock(productId, excludeId);
  return { available, reserved, free: Math.max(0, available - reserved) };
};

// Kurangi stok FEFO: ambil dari batch yang expire paling dekat dulu. Semua channel ikut berubah.
// Hasil: daftar batch yang dipakai [{ expiredDate, qty }] → disimpan untuk dikembalikan kalau batal.
const deductStockFEFO = async (productId, qty, ctx = {}) => {
  const batches = await StockDistributor.findAll({
    where: { productId, account: STOCK_SOURCE, stockQuantity: { [Op.gt]: 0 }, ...notExpired() },
    order: [['expiredDate', 'ASC'], ['id', 'ASC']],
  });
  const total = batches.reduce((a, b) => a + (parseInt(b.stockQuantity) || 0), 0);
  if (total < qty) throw new Error(`Stok gudang tidak cukup (tersedia ${total} karton)`);

  const used = [];
  let left = qty;
  for (const b of batches) {
    if (left <= 0) break;
    const take = Math.min(left, parseInt(b.stockQuantity) || 0);
    const newQty = b.stockQuantity - take;
    const key = { productId, expiredDate: b.expiredDate };
    if (newQty === 0) {
      await StockDistributor.destroy({ where: key }); // batch habis → hilang dari daftar stok
    } else {
      const harga = await getHarga(productId, b.periodDate);
      await StockDistributor.update({ stockQuantity: newQty, totalValue: newQty * harga, lastUpdated: new Date() }, { where: key });
    }
    used.push({ expiredDate: b.expiredDate, qty: take });
    left -= take;
    await recordMovement({ productId, expiredDate: b.expiredDate, type: 'out', qty: take, source: 'outbound' }, ctx); // 1 baris per batch
  }
  return used;
};

// Kembalikan stok ke batch asalnya (pengiriman outbound dibatalkan setelah dimuat)
const restoreStock = async (record, batches = [], user = null) => {
  for (const b of batches) {
    await createStockDistributor({
      brandId: record.brandId, subBrandId: record.subBrandId, productId: record.productId,
      stockQuantity: b.qty, expiredDate: b.expiredDate, avgL3m: 0,
    });
    await recordMovement({ productId: record.productId, expiredDate: b.expiredDate, type: 'in', qty: b.qty, source: 'cancel' },
      { user, leadtimeId: record.id, deliveryNoteId: record.deliveryNoteId, reference: record.shipmentNo, note: 'Sell Out cancelled, returned to warehouse' });
  }
};

// ── KARTU STOK: riwayat 1 produk. from/to (YYYY-MM-DD) opsional.
// Saldo awal = stok sekarang − semua perubahan yang tercatat (+ perubahan sebelum `from` kalau difilter)
const getStockCard = async (productId, { from, to } = {}) => {
  const product = await Product.findByPk(productId, { attributes: ['id', 'name', 'qtyPerCarton'], include: [includeSubBrand] });
  if (!product) return null;
  const current = (await StockDistributor.sum('stockQuantity', { where: { productId, account: STOCK_SOURCE } })) || 0;
  const all = await StockMovement.findAll({ where: { productId }, order: [['createdAt', 'ASC'], ['id', 'ASC']] });
  const delta = (m) => (m.type === 'in' ? m.qty : -m.qty);
  const dayOf = (m) => {
    const d = new Date(m.createdAt);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  let opening = current - all.reduce((a, m) => a + delta(m), 0); // stok sebelum pencatatan pertama
  const rows = [];
  for (const m of all) {
    const day = dayOf(m);
    if (from && day < from) { opening += delta(m); continue; }
    if (to && day > to) continue;
    rows.push(m);
  }
  const totalIn = rows.filter((m) => m.type === 'in').reduce((a, m) => a + m.qty, 0);
  const totalOut = rows.filter((m) => m.type === 'out').reduce((a, m) => a + m.qty, 0);
  const batches = await StockDistributor.findAll({
    where: { productId, account: STOCK_SOURCE }, attributes: ['id', 'expiredDate', 'stockQuantity'],
    order: [['expiredDate', 'ASC'], ['id', 'ASC']],
  });
  return { product, current, opening, totalIn, totalOut, closing: opening + totalIn - totalOut, rows, batches };
};

// ── FORECAST
const findAllForecast = async ({ brandId, subBrandId, productId, periodDate, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (productId)  where.productId  = parseInt(productId);
  if (periodDate) where.periodDate = periodDate;
  if (account)    where.account    = account;
  const rows = await Forecast.findAll({
    where,
    include: [includeBrand, includeSubBrand, includeProduct],
    order: [['periodDate', 'DESC']], ...LIST,
  });
  return applyYearPrice(rows); // week1–4 disimpan dalam KARTON, nilai Rp = karton × harga tahun di kolom Date
};
const getLatestForecastPerBrand = async () => {
  const rows = await Forecast.findAll({
    include: [includeBrand, includeSubBrand, includeProduct],
    order: [['periodDate', 'DESC']], ...LIST,
  });
  return applyYearPrice(rows);
};
const createForecast = async (data) => Forecast.create(data);
const updateForecast = async (id, data) => { const r = await Forecast.findByPk(id); return r ? r.update(data) : null; };
const deleteForecast = async (id) => Forecast.destroy({ where: { id } });

module.exports = {
  findAllLeadtime, createLeadtime, updateLeadtime, deleteLeadtime, applyStock, includeTracking, getHarga, plus24Months,
  stockInfo, deductStockFEFO, restoreStock, recordMovement, getStockCard,
  findAllServiceLevel, getTotalSalesPerBrand, createServiceLevel, updateServiceLevel, deleteServiceLevel,
  findAllStockDistributor, createStockDistributor, updateStockDistributor, deleteStockDistributor,
  findAllForecast, getLatestForecastPerBrand, createForecast, updateForecast, deleteForecast,
};