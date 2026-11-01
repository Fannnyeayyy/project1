const { Brand, SubBrand, Product, ProductPrice } = require('../../models/master-table.model');
const sequelize = require('../../config/database');

// ===== BRAND =====
const createBrand  = async (name) => Brand.create({ name });
const findAllBrands = async () => Brand.findAll();
const findBrandById = async (id) => Brand.findByPk(id);
const updateBrand  = async (id, name) => { const b = await Brand.findByPk(id); return b ? b.update({ name }) : null; };
const deleteBrand  = async (id) => Brand.destroy({ where: { id } });

// ===== SUB BRAND =====
const createSubBrand   = async (name, brandId) => SubBrand.create({ name, brandId });
const findAllSubBrands = async () => SubBrand.findAll();
const findSubBrandById = async (id) => SubBrand.findByPk(id);
const updateSubBrand   = async (id, name, brandId) => { const sb = await SubBrand.findByPk(id); return sb ? sb.update({ name, brandId }) : null; };
const deleteSubBrand   = async (id) => SubBrand.destroy({ where: { id } });

// ===== PRODUCT =====
const createProduct = async (name, subBrandId, hargaPerCarton = 0, qtyPerCarton = 1) => Product.create({ name, subBrandId, hargaPerCarton, qtyPerCarton });

// Fix: hapus alias 'as' yang tidak didefinisikan di model — penyebab fallback ke findAll tanpa include
const findAllProducts = async () => {
    return await Product.findAll({
        include: [
            {
                model: SubBrand,
                attributes: ['id', 'name', 'brandId'],
                include: [{ model: Brand, attributes: ['id', 'name'] }]
            },
            { model: ProductPrice, as: 'prices', attributes: ['year', 'hargaPerCarton'] },
        ],
        order: [['id', 'ASC'], [{ model: ProductPrice, as: 'prices' }, 'year', 'ASC']],
    });
};

const findProductById = async (id) => {
    return await Product.findByPk(id, {
        include: [{
            model: SubBrand,
            attributes: ['id', 'name', 'brandId'],
            include: [{ model: Brand, attributes: ['id', 'name'] }]
        }]
    });
};

const updateProduct = async (id, name, subBrandId, hargaPerCarton, qtyPerCarton) => {
    const product = await Product.findByPk(id);
    return product ? product.update({ name, subBrandId, hargaPerCarton, qtyPerCarton }) : null;
};

const deleteProduct = async (id) => {
    await ProductPrice.destroy({ where: { productId: id } });
    return Product.destroy({ where: { id } });
};

// ===== HARGA PER TAHUN =====
const findProductPrices = async (productId) =>
    ProductPrice.findAll({ where: { productId }, attributes: ['year', 'hargaPerCarton'], order: [['year', 'ASC']] });

// Simpan daftar harga tahunan sekaligus: yang tidak ada di daftar baru dihapus
const replaceProductPrices = async (productId, prices) => {
    await sequelize.transaction(async (t) => {
        await ProductPrice.destroy({ where: { productId }, transaction: t });
        if (prices.length) {
            await ProductPrice.bulkCreate(
                prices.map((p) => ({ productId, year: p.year, hargaPerCarton: p.hargaPerCarton })),
                { transaction: t }
            );
        }
    });
    return findProductPrices(productId);
};

module.exports = {
    createBrand, findAllBrands, findBrandById, updateBrand, deleteBrand,
    createSubBrand, findAllSubBrands, findSubBrandById, updateSubBrand, deleteSubBrand,
    createProduct, findAllProducts, findProductById, updateProduct, deleteProduct,
    findProductPrices, replaceProductPrices,
};