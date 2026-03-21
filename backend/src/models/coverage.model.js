/**
 * coverage.model.js
 * Model untuk tracking distribusi/coverage per tipe (GT / MT).
 *
 * Store              — toko yang diinput manual, tipe GT atau MT
 * CoverageProduct    — produk dari master table yang di-track per tipe coverage
 * StoreProductStatus — checklist per toko × produk (sudah ambil / belum)
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');
const { Product } = require('./master-table.model');

const Store = sequelize.define('store', {
  name: { type: DataTypes.STRING, allowNull: false },
  type: { type: DataTypes.ENUM('GT', 'MT'), allowNull: false },
}, {
  indexes: [{ unique: true, fields: ['name', 'type'] }]
});

const CoverageProduct = sequelize.define('coverage_product', {
  type:      { type: DataTypes.ENUM('GT', 'MT'), allowNull: false },
  productId: { type: DataTypes.INTEGER, allowNull: false, references: { model: Product, key: 'id' } },
}, {
  indexes: [{ unique: true, fields: ['type', 'productId'] }]
});

const StoreProductStatus = sequelize.define('store_product_status', {
  storeId:            { type: DataTypes.INTEGER, allowNull: false, references: { model: Store, key: 'id' } },
  coverageProductId:  { type: DataTypes.INTEGER, allowNull: false, references: { model: CoverageProduct, key: 'id' } },
  fulfilled:          { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});

// Relasi
Product.hasMany(CoverageProduct, { foreignKey: 'productId', onDelete: 'CASCADE' });
CoverageProduct.belongsTo(Product, { foreignKey: 'productId' });

Store.hasMany(StoreProductStatus, { foreignKey: 'storeId', onDelete: 'CASCADE' });
StoreProductStatus.belongsTo(Store, { foreignKey: 'storeId' });

CoverageProduct.hasMany(StoreProductStatus, { foreignKey: 'coverageProductId', onDelete: 'CASCADE' });
StoreProductStatus.belongsTo(CoverageProduct, { foreignKey: 'coverageProductId' });

module.exports = { Store, CoverageProduct, StoreProductStatus };
