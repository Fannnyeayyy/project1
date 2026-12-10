/**
 * tracking.model.js
 * Order Tracking:
 *   - Location     : master lokasi (Pabrik, Gudang Distributor, Customer) lengkap dengan alamat.
 *   - TrackingLog  : riwayat lama per SKU (sebelum ada Surat Jalan). Riwayat baru ada di DeliveryLog
 *                    (models/deliveryNote.model.js) — tabel ini dipertahankan supaya database lama tetap terbaca.
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');
const { LeadtimeDelivery } = require('./detail.model');
const User = require('./user.model');

const Location = sequelize.define('location', {
  name:    { type: DataTypes.STRING, allowNull: false },
  type:    { type: DataTypes.STRING, allowNull: false },  // factory | warehouse | customer
  account: { type: DataTypes.STRING, allowNull: true },   // channel customer (indomaret/alfamart/mt/gt)
  address: { type: DataTypes.TEXT, allowNull: false },
  city:    { type: DataTypes.STRING, allowNull: true },
  pic:     { type: DataTypes.STRING, allowNull: true },   // nama penanggung jawab di lokasi
  phone:   { type: DataTypes.STRING, allowNull: true },
  latitude:  { type: DataTypes.DECIMAL(10, 7), allowNull: true }, // titik peta (Live Map)
  longitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
}, { paranoid: true });

const TrackingLog = sequelize.define('tracking_log', {
  leadtimeId: { type: DataTypes.INTEGER, allowNull: false },
  event:      { type: DataTypes.STRING, allowNull: false }, // step | issue | cancel | admin
  step:       { type: DataTypes.INTEGER, allowNull: true }, // tahap setelah kejadian ini
  label:      { type: DataTypes.STRING, allowNull: false },
  note:       { type: DataTypes.TEXT, allowNull: true },
  qty:        { type: DataTypes.INTEGER, allowNull: true },
  userId:     { type: DataTypes.INTEGER, allowNull: true },
  username:   { type: DataTypes.STRING, allowNull: true },
  photos:     { type: DataTypes.TEXT, allowNull: true },          // JSON: ["tracking/xxx.jpg", ...]
  latitude:   { type: DataTypes.DECIMAL(10, 7), allowNull: true }, // lokasi GPS driver (saat Check In)
  longitude:  { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  accuracy:   { type: DataTypes.INTEGER, allowNull: true },       // akurasi GPS dalam meter
});

// constraints: false → tidak bikin foreign key baru di tabel lama (aman untuk database yang sudah ada)
LeadtimeDelivery.belongsTo(Location, { as: 'origin', foreignKey: 'originId', constraints: false });
LeadtimeDelivery.belongsTo(Location, { as: 'destination', foreignKey: 'destinationId', constraints: false });
LeadtimeDelivery.belongsTo(User, { as: 'driver', foreignKey: 'driverId', constraints: false });
LeadtimeDelivery.hasMany(TrackingLog, { as: 'logs', foreignKey: 'leadtimeId', constraints: false });
TrackingLog.belongsTo(LeadtimeDelivery, { foreignKey: 'leadtimeId', constraints: false });

module.exports = { Location, TrackingLog };