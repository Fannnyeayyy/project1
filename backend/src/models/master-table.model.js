/**
 * master-table.model.js
 * Versi 3 — tambah hargaPerCarton dan qtyPerCarton di Product.
 * Digunakan untuk auto-kalkulasi totalValue di StockDistributor & StockIndomaret.
 *
 * hargaPerCarton : harga dasar per karton (Rp) — dipakai kalau harga tahunan belum diisi
 * qtyPerCarton   : jumlah unit dalam 1 karton (pcs)
 *
 * ProductPrice (Versi 4) — riwayat harga per tahun.
 *   Satu produk bisa punya banyak harga, satu per tahun (2025: Rp 120.000, 2026: Rp 128.000).
 *   Dipakai untuk menghitung nilai Rupiah di Service Level, Product Performance,
 *   Dashboard, dan Stock Distributor sesuai tahun datanya.
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

const Brand = sequelize.define('brand', {
  name: { type: DataTypes.STRING, allowNull: false, unique: true },
});

const SubBrand = sequelize.define('sub_brand', {
  name:    { type: DataTypes.STRING, allowNull: false },
  brandId: { type: DataTypes.INTEGER, allowNull: false }
}, {
  indexes: [{ unique: true, fields: ['name', 'brandId'] }]
});

const Product = sequelize.define('product', {
  name:      { type: DataTypes.STRING, allowNull: false },
  subBrandId:{ type: DataTypes.INTEGER, allowNull: false },
  // Baru: harga dan qty per karton untuk kalkulasi totalValue
  hargaPerCarton: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: false,
    defaultValue: 0
  },
  qtyPerCarton: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1
  }
}, {
  indexes: [{ unique: true, fields: ['name', 'subBrandId'] }]
});

const ProductPrice = sequelize.define('product_price', {
  productId:      { type: DataTypes.INTEGER, allowNull: false },
  year:           { type: DataTypes.INTEGER, allowNull: false },
  hargaPerCarton: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
}, {
  indexes: [{ unique: true, fields: ['productId', 'year'] }] // 1 harga per produk per tahun
});

Brand.hasMany(SubBrand, { foreignKey: 'brandId', onDelete: 'CASCADE' });
SubBrand.belongsTo(Brand, { foreignKey: 'brandId' });
SubBrand.hasMany(Product, { foreignKey: 'subBrandId', onDelete: 'CASCADE' });
Product.belongsTo(SubBrand, { foreignKey: 'subBrandId' });
Product.hasMany(ProductPrice, { foreignKey: 'productId', as: 'prices', onDelete: 'CASCADE' });
ProductPrice.belongsTo(Product, { foreignKey: 'productId' });

module.exports = { Brand, SubBrand, Product, ProductPrice };