/**
 * detail.repository.js
 * Layer akses database — semua query support filter 'account'.
 * Stock Distributor: create/update/delete auto-sync kedua account.
 * Leadtime: auto-add Stock Distributor saat status = 'Delivered'.
 * Harga per karton mengikuti harga tahunan produk (lihat utils/productPrice.util.js).
 */
const { LeadtimeDelivery, StockIndomaret, ServiceLevelPerformance, StockDistributor, Forecast } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { fn, col } = require('sequelize');
const { getPriceForDate, applyYearPrice } = require('../../utils/productPrice.util');

const includeBrand    = { model: Brand,    attributes: ['id', 'name'] };
const includeSubBrand = { model: SubBrand, attributes: ['id', 'name'] };
const includeProduct  = { model: Product,  attributes: ['id', 'name', 'hargaPerCarton', 'qtyPerCarton'] };

// Harga per karton sesuai tahun dari tanggal data (kosong = tahun ini)
const getHarga = async (productId, date) => getPriceForDate(productId, date);

// ── HELPER: Auto-add Stock Distributor (kedua account)
// Stok dicatat PER BATCH: kuncinya produk + expire date.
//   - expire date sama dengan batch yang sudah ada → qty ditambahkan ke batch itu
//   - expire date beda                              → jadi batch (baris) baru
// Expire date default: 24 bulan dari tanggal barang masuk (ETA), bisa diubah lewat Edit
const plus24Months = (dateStr) => {
  const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  d.setMonth(d.getMonth() + 24);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const autoCreateSD = async (data) => {
  const harga = await getHarga(data.productId, data.eta);
  const qtyAdd = parseInt(data.qtyOrder) || 0;

  const expiredDate = plus24Months(data.eta);
  for (const acc of ['indomaret', 'alfamart']) {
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
const findAllLeadtime = async ({ brandId, subBrandId, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (account)    where.account    = account;
  return LeadtimeDelivery.findAll({ where, include: [includeBrand, includeSubBrand, includeProduct], order: [['createdAt', 'DESC']] });
};

const createLeadtime = async (data) => {
  const record = await LeadtimeDelivery.create(data);
  if (data.status === 'Delivered') await autoCreateSD(data);
  return record;
};

const updateLeadtime = async (id, data) => {
  const r = await LeadtimeDelivery.findByPk(id);
  if (!r) return null;
  const wasBefore = r.status;
  await r.update(data);
  if (data.status === 'Delivered' && wasBefore !== 'Delivered') {
    await autoCreateSD({ ...r.toJSON(), ...data });
  }
  return r;
};

const deleteLeadtime = async (id) => LeadtimeDelivery.destroy({ where: { id } });

// ── STOCK INDOMARET
const findAllStockIndomaret = async ({ brandId, subBrandId, periodDate, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (periodDate) where.periodDate = periodDate;
  if (account)    where.account    = account;
  return StockIndomaret.findAll({ where, include: [includeBrand, includeSubBrand, includeProduct], order: [['createdAt', 'DESC']] });
};
const createStockIndomaret = async (data) => {
  const harga = await getHarga(data.productId, data.periodDate);
  data.totalValue = (parseInt(data.avgL3m) || 0) * harga;
  return StockIndomaret.create(data);
};
const updateStockIndomaret = async (id, data) => {
  const r = await StockIndomaret.findByPk(id);
  if (!r) return null;
  const harga = await getHarga(data.productId || r.productId, data.periodDate || r.periodDate);
  data.totalValue = (parseInt(data.avgL3m ?? r.avgL3m) || 0) * harga;
  return r.update(data);
};
const deleteStockIndomaret = async (id) => StockIndomaret.destroy({ where: { id } });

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

// ── STOCK DISTRIBUTOR (per batch, auto-sync kedua account)
// 1 baris = 1 batch = produk + expire date. Indomaret & Alfamart selalu punya salinan batch yang sama.
const otherAccountOf = (acc) => (acc === 'indomaret' ? 'alfamart' : 'indomaret');

const findAllStockDistributor = async ({ brandId, subBrandId, periodDate, account } = {}) => {
  const where = {};
  if (brandId)    where.brandId    = parseInt(brandId);
  if (subBrandId) where.subBrandId = parseInt(subBrandId);
  if (periodDate) where.periodDate = periodDate;
  if (account)    where.account    = account;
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
    where: { productId: data.productId, expiredDate: data.expiredDate, account: 'indomaret' },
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
  const indomaret = await StockDistributor.create({ ...data, account: 'indomaret' });
  await StockDistributor.create({ ...data, account: 'alfamart' });
  return indomaret;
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

  // Sync ke batch pasangannya di account lain (tanpa overwrite account)
  const { account, ...syncData } = data;
  const pair = await StockDistributor.findOne({
    where: { ...old, account: otherAccountOf(r.account) }
  });
  if (pair) await pair.update(syncData);

  return r;
};

const deleteStockDistributor = async (id) => {
  const r = await StockDistributor.findByPk(id);
  if (!r) return 0;
  await StockDistributor.destroy({
    where: { productId: r.productId, expiredDate: r.expiredDate, account: otherAccountOf(r.account) }
  });
  return StockDistributor.destroy({ where: { id } });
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
  findAllLeadtime, createLeadtime, updateLeadtime, deleteLeadtime,
  findAllStockIndomaret, createStockIndomaret, updateStockIndomaret, deleteStockIndomaret,
  findAllServiceLevel, getTotalSalesPerBrand, createServiceLevel, updateServiceLevel, deleteServiceLevel,
  findAllStockDistributor, createStockDistributor, updateStockDistributor, deleteStockDistributor,
  findAllForecast, getLatestForecastPerBrand, createForecast, updateForecast, deleteForecast,
};