/**
 * vehicle.model.js — ARMADA (daftar truk distributor).
 * Kapasitas dalam karton. Default kapasitas mengikuti jenis truk (VEHICLE_TYPES di utils/tracking.util.js),
 * tapi bisa diubah per truk kalau ukuran baknya beda.
 * Aturan: 1 truk hanya untuk 1 surat jalan aktif; muatan SJ tidak boleh melebihi kapasitas truknya.
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

const Vehicle = sequelize.define('vehicle', {
  plate:    { type: DataTypes.STRING, allowNull: false },  // no. polisi, huruf besar: AD 8123 KA
  type:     { type: DataTypes.STRING, allowNull: false },  // Wingbox | Fuso | CDD | CDE | Blind Van
  capacity: { type: DataTypes.INTEGER, allowNull: false }, // karton
  notes:    { type: DataTypes.STRING, allowNull: true },
}, { paranoid: true }); // dihapus = disembunyikan; SJ lama tetap bisa menampilkan truknya

module.exports = { Vehicle };
