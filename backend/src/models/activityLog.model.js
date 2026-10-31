/**
 * activityLog.model.js
 * Riwayat aktivitas pengguna: siapa melakukan apa, di modul mana, dan kapan.
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

const ActivityLog = sequelize.define('activity_log', {
  userId:      { type: DataTypes.INTEGER, allowNull: true },
  username:    { type: DataTypes.STRING, allowNull: false },
  action:      { type: DataTypes.STRING, allowNull: false },   // Login, Login Gagal, Tambah, Edit, Hapus
  module:      { type: DataTypes.STRING, allowNull: false },   // Brand, Product, Leadtime Delivery, User, dll
  description: { type: DataTypes.TEXT, allowNull: true },      // nama data yang diubah
  ipAddress:   { type: DataTypes.STRING, allowNull: true },
}, {
  updatedAt: false, // log tidak pernah diubah, cukup createdAt
});

module.exports = ActivityLog;
