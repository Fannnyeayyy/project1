/**
 * coverage.repository.js
 * Data access layer untuk coverage/distribution tracking.
 */
const { Store, CoverageProduct, StoreProductStatus } = require('../../models/coverage.model');
const { Product, SubBrand, Brand } = require('../../models/master-table.model');

const includeProduct = {
  model: Product,
  attributes: ['id', 'name', 'hargaPerCarton', 'qtyPerCarton'],
  include: [{ model: SubBrand, attributes: ['id', 'name'], include: [{ model: Brand, attributes: ['id', 'name'] }] }]
};

// ── STORE
const findAllStores = async (type) => {
  const where = {};
  if (type) where.type = type;
  return Store.findAll({ where, order: [['name', 'ASC']] });
};
const createStore = async (data) => Store.create(data);
const updateStore = async (id, data) => {
  const r = await Store.findByPk(id);
  return r ? r.update(data) : null;
};
const deleteStore = async (id) => {
  const r = await Store.findByPk(id);
  if (!r) return null;
  await StoreProductStatus.destroy({ where: { storeId: id } });
  await r.destroy();
  return true;
};

// ── COVERAGE PRODUCT
const findAllCoverageProducts = async (type) => {
  const where = {};
  if (type) where.type = type;
  return CoverageProduct.findAll({ where, include: [includeProduct], order: [['createdAt', 'ASC']] });
};
const createCoverageProduct = async (data) => CoverageProduct.create(data);
const deleteCoverageProduct = async (id) => {
  const r = await CoverageProduct.findByPk(id);
  if (!r) return null;
  await StoreProductStatus.destroy({ where: { coverageProductId: id } });
  await r.destroy();
  return true;
};

// ── STORE PRODUCT STATUS
const findAllStatus = async (type) => {
  const stores = await Store.findAll({ where: { type }, order: [['name', 'ASC']] });
  const cps = await CoverageProduct.findAll({ where: { type }, include: [includeProduct], order: [['createdAt', 'ASC']] });
  const statuses = await StoreProductStatus.findAll({
    include: [
      { model: Store, where: { type }, attributes: ['id', 'name', 'type'] },
      { model: CoverageProduct, attributes: ['id', 'type', 'productId'], include: [includeProduct] }
    ]
  });
  return { stores, coverageProducts: cps, statuses };
};

const upsertStatus = async (storeId, coverageProductId, fulfilled) => {
  // Pastikan toko dan produk ada, dan tipenya sama (MT dengan MT, GT dengan GT)
  const [store, cp] = await Promise.all([Store.findByPk(storeId), CoverageProduct.findByPk(coverageProductId)]);
  if (!store) throw new Error('Toko tidak ditemukan');
  if (!cp) throw new Error('Produk coverage tidak ditemukan');
  if (store.type !== cp.type) throw new Error(`Toko ${store.type} tidak bisa diberi status produk ${cp.type}`);

  const [record] = await StoreProductStatus.findOrCreate({
    where: { storeId, coverageProductId },
    defaults: { fulfilled }
  });
  if (record.fulfilled !== fulfilled) await record.update({ fulfilled });
  return record;
};

const bulkUpsertStatus = async (updates) => {
  const results = [];
  for (const { storeId, coverageProductId, fulfilled } of updates) {
    results.push(await upsertStatus(storeId, coverageProductId, fulfilled));
  }
  return results;
};

module.exports = {
  findAllStores, createStore, updateStore, deleteStore,
  findAllCoverageProducts, createCoverageProduct, deleteCoverageProduct,
  findAllStatus, upsertStatus, bulkUpsertStatus,
};