/**
 * stockMovement.model.js — KARTU STOK
 * Setiap perubahan stok gudang dicatat 1 baris: kapan, masuk/keluar, berapa, sisa stok setelahnya, sebab & siapa.
 *   source:
 *     inbound       → barang masuk dari pabrik (Inbound selesai / Leadtime Delivered)
 *     outbound      → barang keluar ke customer saat dimuat (per batch, FEFO)
 *     cancel        → outbound dibatalkan setelah dimuat, stok dikembalikan
 *     manual_add    → admin menambah stok di tab Stock Distributor
 *     manual_edit   → admin mengubah qty batch (selisihnya yang dicatat)
 *     manual_delete → admin menghapus batch
 *     sales         → penjualan ke channel, dicatat per minggu per channel (data seed / simulasi)
 *     expired       → batch kedaluwarsa dibuang dari gudang
 * Stok sama untuk semua channel, jadi kartu stok cukup 1 per produk (tidak per channel).
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

const StockMovement = sequelize.define('stock_movement', {
  productId:   { type: DataTypes.INTEGER, allowNull: false },
  expiredDate: { type: DataTypes.DATEONLY, allowNull: true },  // batch yang berubah
  type:        { type: DataTypes.STRING, allowNull: false },    // in | out
  qty:         { type: DataTypes.INTEGER, allowNull: false },   // selalu positif (arah dari type)
  balance:     { type: DataTypes.INTEGER, allowNull: false },   // total stok produk setelah perubahan
  source:      { type: DataTypes.STRING, allowNull: false },
  reference:   { type: DataTypes.STRING, allowNull: true },     // no. surat jalan / DO
  leadtimeId:  { type: DataTypes.INTEGER, allowNull: true },    // item SKU terkait (leadtime)
  deliveryNoteId: { type: DataTypes.INTEGER, allowNull: true }, // surat jalan terkait (Order Tracking)
  note:        { type: DataTypes.STRING, allowNull: true },
  userId:      { type: DataTypes.INTEGER, allowNull: true },
  username:    { type: DataTypes.STRING, allowNull: true },
}, { indexes: [{ fields: ['productId', 'createdAt'] }] });

module.exports = StockMovement;