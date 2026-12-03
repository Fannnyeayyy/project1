/**
 * detail.repository.js
 * Layer akses database — semua query support filter 'account'.
 * Stock Distributor: create/update/delete auto-sync kedua account.
 * Leadtime: auto-add Stock Distributor saat status = 'Delivered' (sekali saja, ditandai stockApplied).
 *   Pengiriman dengan driver (Order Tracking) menambah stok sebesar qty diterima baik.
 * Harga per karton mengikuti harga tahunan produk (lihat utils/productPrice.util.js).
 */
const { LeadtimeDelivery, ServiceLevelPerformance, StockDistributor, Forecast } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { fn, col, Op } = require('sequelize');
const { getPriceForDate, applyYearPrice } = require('../../utils/productPrice.util');
const { Location, TrackingLog } = require('../../models/tracking.model');
const User = require('../../models/user.model');
const { stepLabel } = require('../../utils/tracking.util');

const includeBrand    = { model: Brand,    attributes: ['id', 'name'] };
const includeSubBrand = { model: SubBrand, attributes: ['id', 'name'] };
const includeProduct  = { model: Product,  attributes: ['id', 'name', 'hargaPerCarton', 'qtyPerCarton'] };

// Harga per karton sesuai tahun dari tanggal data (kosong = tahun ini)
const getHarga = async (productId, date) => getPriceForDate(productId, date);

// Semua channel penjualan. Stock Distributor = stok gudang distributor, jadi SAMA untuk semua channel:
// tiap batch disimpan salinannya per channel, dan yang ditampilkan selalu salinan STOCK_SOURCE.
const ALL_ACCOUNTS = ['indomaret', 'alfamart', 'mt', 'gt'];
const STOCK_SOURCE = 'indomaret';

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
];

const findAllLeadtime = async ({ brandId, subBrandId, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (account)    where.account    = account;
  // Tab Leadtime = barang masuk dari pabrik. Pengiriman ke customer (outbound) hanya di Order Tracking.
  where.direction = 'inbound';
  return LeadtimeDelivery.findAll({ where, include: [includeBrand, includeSubBrand, includeProduct, ...includeTracking], order: [['createdAt', 'DESC']] });
};

const logTracking = (leadtimeId, user, { photos, ...entry }) =>
  TrackingLog.create({
    leadtimeId, userId: user?.id ?? null, username: user?.username ?? null, ...entry,
    photos: photos && photos.length ? JSON.stringify(photos) : null,
  });

// Kolom tracking yang boleh diisi admin lewat form Leadtime
const cleanTracking = (data) => {
  const out = { ...data };
  for (const k of ['originId', 'destinationId', 'driverId']) if (k in out) out[k] = out[k] ? parseInt(out[k]) : null;
  // kolom ini hanya diubah lewat alur driver
  delete out.trackingStep; delete out.qtyLoaded; delete out.qtyReceived; delete out.qtyDamaged;
  delete out.shipmentNo; delete out.stockApplied; delete out.stockBatches; delete out.receivedBy;
  return out;
};

// Tambah stok sekali saja: qty diterima baik (kalau lewat tracking) atau qty order. Hanya inbound.
const applyStock = async (record) => {
  if (record.stockApplied || record.direction === 'outbound') return;
  const qty = record.qtyReceived ?? record.qtyOrder;
  await autoCreateSD(record.toJSON(), qty);
  await record.update({ stockApplied: true });
};

const createLeadtime = async (input, user) => {
  const data = cleanTracking(input);
  // Pilih driver → pengiriman masuk Order Tracking: mulai dari tahap 1, status On Process
  if (data.driverId) { data.trackingStep = 1; data.status = 'On Process'; }
  const record = await LeadtimeDelivery.create(data);
  if (record.trackingStep) await logTracking(record.id, user, { event: 'step', step: 1, label: stepLabel(1), qty: record.qtyOrder });
  if (record.status === 'Delivered') await applyStock(record);
  return record;
};

const updateLeadtime = async (id, input, user) => {
  const r = await LeadtimeDelivery.findByPk(id);
  if (!r) return null;
  const data = cleanTracking(input);
  const wasBefore = r.status;
  // Driver baru dipilih untuk pengiriman yang belum ada tracking-nya & belum selesai → mulai tahap 1
  const startTracking = data.driverId && !r.trackingStep && !['Delivered', 'Cancelled'].includes(data.status);
  if (startTracking) { data.trackingStep = 1; if (data.status !== 'Delayed') data.status = 'On Process'; }
  const driverChanged = r.trackingStep && data.driverId && data.driverId !== r.driverId;
  await r.update(data);

  if (startTracking) await logTracking(r.id, user, { event: 'step', step: 1, label: stepLabel(1), qty: r.qtyOrder });
  if (driverChanged) {
    const d = await User.findByPk(data.driverId);
    await logTracking(r.id, user, { event: 'admin', step: r.trackingStep, label: 'Driver Changed', note: d ? `Driver: ${d.username}` : null });
  }
  if (r.trackingStep && data.status && data.status !== wasBefore) {
    if (data.status === 'Cancelled') await logTracking(r.id, user, { event: 'cancel', step: r.trackingStep, label: 'Cancelled', note: data.notes || null });
    else if (data.status === 'Delivered') await logTracking(r.id, user, { event: 'admin', step: r.trackingStep, label: 'Marked Delivered by Admin' });
  }
  if (r.status === 'Delivered' && wasBefore !== 'Delivered') await applyStock(r);
  return r;
};

const deleteLeadtime = async (id) => LeadtimeDelivery.destroy({ where: { id } });

// ── SERVICE LEVEL PERFORMANCE
const findAllServiceLevel = async ({ brandId, subBrandId, periodDate, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (periodDate) where.periodDate = periodDate;
  if (account)    where.account    = account;
  const rows = await ServiceLevelPerformance.findAll({ where, include: [includeBrand, includeSubBrand, includeProduct], order: [['createdAt', 'DESC']] });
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
    order: [['expiredDate', 'ASC'], ['id', 'ASC']],
  });
  return applyYearPrice(rows);
};

const createStockDistributor = async (data) => {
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
    return { ...existing.toJSON(), merged: true };
  }

  const harga = await getHarga(data.productId, data.periodDate);
  data.totalValue = qty * harga;
  const source = await StockDistributor.create({ ...data, account: STOCK_SOURCE });
  await StockDistributor.bulkCreate(
    ALL_ACCOUNTS.filter((a) => a !== STOCK_SOURCE).map((account) => ({ ...data, account }))
  );
  return source;
};

const updateStockDistributor = async (id, data) => {
  const r = await StockDistributor.findByPk(id);
  if (!r) return null;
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

  return r;
};

const deleteStockDistributor = async (id) => {
  const r = await StockDistributor.findByPk(id);
  if (!r) return 0;
  await StockDistributor.destroy({
    where: { productId: r.productId, expiredDate: r.expiredDate, account: otherAccountsOf(r.account) }
  });
  return StockDistributor.destroy({ where: { id } });
};

// ── STOK UNTUK PENGIRIMAN OUTBOUND (gudang → customer)
const sumStock = async (productId) =>
  (await StockDistributor.sum('stockQuantity', { where: { productId, account: STOCK_SOURCE } })) || 0;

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
const deductStockFEFO = async (productId, qty) => {
  const batches = await StockDistributor.findAll({
    where: { productId, account: STOCK_SOURCE, stockQuantity: { [Op.gt]: 0 } },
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
  }
  return used;
};

// Kembalikan stok ke batch asalnya (pengiriman outbound dibatalkan setelah dimuat)
const restoreStock = async (record, batches = []) => {
  for (const b of batches) {
    await createStockDistributor({
      brandId: record.brandId, subBrandId: record.subBrandId, productId: record.productId,
      stockQuantity: b.qty, expiredDate: b.expiredDate, avgL3m: 0,
    });
  }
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
    order: [['periodDate', 'DESC']]
  });
  return applyYearPrice(rows); // week1–4 disimpan dalam KARTON, nilai Rp = karton × harga tahun di kolom Date
};
const getLatestForecastPerBrand = async () => {
  const rows = await Forecast.findAll({
    include: [includeBrand, includeSubBrand, includeProduct],
    order: [['periodDate', 'DESC']]
  });
  return applyYearPrice(rows);
};
const createForecast = async (data) => Forecast.create(data);
const updateForecast = async (id, data) => { const r = await Forecast.findByPk(id); return r ? r.update(data) : null; };
const deleteForecast = async (id) => Forecast.destroy({ where: { id } });

module.exports = {
  findAllLeadtime, createLeadtime, updateLeadtime, deleteLeadtime, applyStock, logTracking, includeTracking,
  stockInfo, deductStockFEFO, restoreStock,
  findAllServiceLevel, getTotalSalesPerBrand, createServiceLevel, updateServiceLevel, deleteServiceLevel,
  findAllStockDistributor, createStockDistributor, updateStockDistributor, deleteStockDistributor,
  findAllForecast, getLatestForecastPerBrand, createForecast, updateForecast, deleteForecast,
};