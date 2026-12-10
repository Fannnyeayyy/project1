const repo = require('./master.repository');
const { Op } = require('sequelize');
const { SubBrand, Product } = require('../../models/master-table.model');
const { LeadtimeDelivery, ServiceLevelPerformance, StockDistributor, Forecast } = require('../../models/detail.model');
const StockMovement = require('../../models/stockMovement.model');

// Hapus master yang sudah punya transaksi = riwayat ikut terhapus (relasi CASCADE).
// Jadi ditolak kalau masih dipakai di Leadtime / Surat Jalan, Stock, Service Level, Forecast, atau Kartu Stok.
const assertUnused = async (where, productIds, label) => {
    const [lt, sl, st, fc, mv] = await Promise.all([
        LeadtimeDelivery.count({ where }), ServiceLevelPerformance.count({ where }),
        StockDistributor.count({ where }), Forecast.count({ where }),
        productIds.length ? StockMovement.count({ where: { productId: { [Op.in]: productIds } } }) : 0,
    ]);
    const parts = [[lt, 'Leadtime/Surat Jalan'], [st, 'Stock'], [sl, 'Service Level'], [fc, 'Forecast'], [mv, 'Kartu Stok']]
        .filter(([n]) => n > 0).map(([n, t]) => `${n} ${t}`);
    if (parts.length) throw new Error(`${label} masih dipakai di ${parts.join(', ')} — tidak bisa dihapus supaya riwayatnya tidak ikut hilang`);
};

// ===== BRAND SERVICES =====
const createBrand = async (name) => {
    return await repo.createBrand(name);
}

const findAllBrands = async () => {
    return await repo.findAllBrands();
}

const findBrandById = async (id) => {
    return await repo.findBrandById(id);
}

const updateBrand = async (id, name) => {
    return await repo.updateBrand(id, name);
}

const deleteBrand = async (id) => {
    const sbIds = (await SubBrand.findAll({ where: { brandId: id }, attributes: ['id'] })).map((x) => x.id);
    const pIds = sbIds.length ? (await Product.findAll({ where: { subBrandId: { [Op.in]: sbIds } }, attributes: ['id'] })).map((x) => x.id) : [];
    await assertUnused({ [Op.or]: [{ brandId: id }, ...(pIds.length ? [{ productId: { [Op.in]: pIds } }] : [])] }, pIds, 'Brand ini');
    return await repo.deleteBrand(id);
}

// ===== SUB BRAND SERVICES =====
const createSubBrand = async (name, brandId) => {
    return await repo.createSubBrand(name, brandId);
}

const findAllSubBrands = async () => {
    return await repo.findAllSubBrands();
}

const findSubBrandById = async (id) => {
    return await repo.findSubBrandById(id);
}

const updateSubBrand = async (id, name, brandId) => {
    return await repo.updateSubBrand(id, name, brandId);
}

const deleteSubBrand = async (id) => {
    const pIds = (await Product.findAll({ where: { subBrandId: id }, attributes: ['id'] })).map((x) => x.id);
    await assertUnused({ [Op.or]: [{ subBrandId: id }, ...(pIds.length ? [{ productId: { [Op.in]: pIds } }] : [])] }, pIds, 'Sub brand ini');
    return await repo.deleteSubBrand(id);
}

// ===== PRODUCT SERVICES =====
const createProduct = async (name, subBrandId, hargaPerCarton = 0, qtyPerCarton = 1) => {
    return await repo.createProduct(name, subBrandId, hargaPerCarton, qtyPerCarton);
}

const findAllProducts = async () => {
    return await repo.findAllProducts();
}

const findProductById = async (id) => {
    return await repo.findProductById(id);
}

const updateProduct = async (id, name, subBrandId, hargaPerCarton, qtyPerCarton) => {
    return await repo.updateProduct(id, name, subBrandId, hargaPerCarton, qtyPerCarton);
}

const deleteProduct = async (id) => {
    await assertUnused({ productId: id }, [Number(id)], 'Produk ini');
    return await repo.deleteProduct(id);
}

module.exports = {
    // Brand
    createBrand,
    findAllBrands,
    findBrandById,
    updateBrand,
    deleteBrand,
    // Sub Brand
    createSubBrand,
    findAllSubBrands,
    findSubBrandById,
    updateSubBrand,
    deleteSubBrand,
    // Product
    createProduct,
    findAllProducts,
    findProductById,
    updateProduct,
    deleteProduct
}