/**
 * deliveryNote.model.js — SURAT JALAN (SJ)
 * 1 SJ = 1 truk = 1 driver, berisi banyak SKU, bisa ke beberapa tujuan (multi-drop).
 *
 *   DeliveryNote  : kepala SJ — no. SJ, Sell In / Sell Out, asal, driver, truk, tahap, status, denda, force majeure
 *   DeliveryStop  : tujuan SJ (1 untuk pengiriman biasa, >1 untuk multi-drop), masing-masing punya ETA & check-in
 *   Item SKU      : tetap memakai tabel leadtime_deliveries (1 baris = 1 SKU), ditautkan lewat deliveryNoteId & stopId.
 *                   Jadi tab Leadtime, Service Level, Dashboard, dan Kartu Stok yang menghitung per SKU tetap jalan.
 *   DeliveryLog   : riwayat SJ (timeline) + foto + GPS
 *   TruckPosition : posisi GPS truk yang dikirim HP driver tiap 10 menit selama On the Way (Live Map)
 *
 * direction: 'inbound' = Sell In (Pabrik → Gudang) · 'outbound' = Sell Out (Gudang → Customer)
 */
const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');
const { LeadtimeDelivery } = require('./detail.model');
const { Location } = require('./tracking.model');
const User = require('./user.model');
const { Vehicle } = require('./vehicle.model');

const DeliveryNote = sequelize.define('delivery_note', {
  sjNo:         { type: DataTypes.STRING, allowNull: false, unique: true }, // SJ-20261207-001
  direction:    { type: DataTypes.STRING, allowNull: false },  // inbound (Sell In) | outbound (Sell Out)
  originId:     { type: DataTypes.INTEGER, allowNull: false },
  driverId:     { type: DataTypes.INTEGER, allowNull: true },  // ditentukan admin, driver tinggal menerima
  vehicleId:    { type: DataTypes.INTEGER, allowNull: true },  // truk dari Master Trucks
  vehiclePlate: { type: DataTypes.STRING, allowNull: true },   // no. polisi saat SJ dibuat (tetap tampil walau truk dihapus)
  departDate:   { type: DataTypes.DATEONLY, allowNull: false }, // tanggal keluar dari asal
  trackingStep: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }, // 1–8, lihat utils/tracking.util.js
  status:       { type: DataTypes.STRING, allowNull: false, defaultValue: 'On Process' },
  // On Process | Delayed | Returning (batal otomatis, barang dibawa balik) | Delivered | Delivered - Short | Cancelled
  autoCancelled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }, // dibatalkan sistem (lewat batas hari)
  checkerName:  { type: DataTypes.STRING, allowNull: true },   // petugas yang ikut memverifikasi SJ di tahap 4
  stockApplied: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }, // Sell Out: stok sudah dikurangi?
  lossValue:    { type: DataTypes.BIGINT, allowNull: true },   // nilai (Rp) barang kurang + rusak
  penalty:      { type: DataTypes.BIGINT, allowNull: true },   // denda driver (Rp)
  fmStatus:     { type: DataTypes.STRING, allowNull: false, defaultValue: 'none' }, // force majeure: none | requested | approved | rejected
  fmReason:     { type: DataTypes.TEXT, allowNull: true },
  notes:        { type: DataTypes.TEXT, allowNull: true },
  completedAt:  { type: DataTypes.DATE, allowNull: true },
});

const DeliveryStop = sequelize.define('delivery_stop', {
  deliveryNoteId: { type: DataTypes.INTEGER, allowNull: false },
  seq:            { type: DataTypes.INTEGER, allowNull: false },   // urutan tujuan (1, 2, 3…)
  destinationId:  { type: DataTypes.INTEGER, allowNull: false },
  account:        { type: DataTypes.STRING, allowNull: true },     // channel tujuan (Sell Out)
  eta:            { type: DataTypes.DATEONLY, allowNull: false },  // ETA terbaru
  etaOriginal:    { type: DataTypes.DATEONLY, allowNull: false },  // ETA awal (untuk KPI)
  status:         { type: DataTypes.STRING, allowNull: false, defaultValue: 'pending' }, // pending | arrived | done | cancelled
  arrivedAt:      { type: DataTypes.DATE, allowNull: true },
  doneAt:         { type: DataTypes.DATE, allowNull: true },
  receivedBy:     { type: DataTypes.STRING, allowNull: true },     // nama penerima (serah terima)
});

const DeliveryLog = sequelize.define('delivery_log', {
  deliveryNoteId: { type: DataTypes.INTEGER, allowNull: false },
  stopId:         { type: DataTypes.INTEGER, allowNull: true },
  event:          { type: DataTypes.STRING, allowNull: false }, // step | issue | cancel | admin | eta | fm
  step:           { type: DataTypes.INTEGER, allowNull: true },
  label:          { type: DataTypes.STRING, allowNull: false },
  note:           { type: DataTypes.TEXT, allowNull: true },
  qty:            { type: DataTypes.INTEGER, allowNull: true },
  userId:         { type: DataTypes.INTEGER, allowNull: true },
  username:       { type: DataTypes.STRING, allowNull: true },
  photos:         { type: DataTypes.TEXT, allowNull: true },          // JSON: ["tracking/xxx.jpg"]
  latitude:       { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  longitude:      { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  accuracy:       { type: DataTypes.INTEGER, allowNull: true },
});

const TruckPosition = sequelize.define('truck_position', {
  deliveryNoteId: { type: DataTypes.INTEGER, allowNull: false },
  latitude:       { type: DataTypes.DECIMAL(10, 7), allowNull: false },
  longitude:      { type: DataTypes.DECIMAL(10, 7), allowNull: false },
  accuracy:       { type: DataTypes.INTEGER, allowNull: true },  // meter
  recordedAt:     { type: DataTypes.DATE, allowNull: false },
}, { timestamps: false, indexes: [{ fields: ['deliveryNoteId', 'recordedAt'] }] });

// constraints: false → tidak menambah foreign key ke tabel lama
DeliveryNote.belongsTo(Location, { as: 'origin', foreignKey: 'originId', constraints: false });
DeliveryNote.belongsTo(User, { as: 'driver', foreignKey: 'driverId', constraints: false });
DeliveryNote.belongsTo(Vehicle, { as: 'vehicle', foreignKey: 'vehicleId', constraints: false });
DeliveryNote.hasMany(DeliveryStop, { as: 'stops', foreignKey: 'deliveryNoteId', constraints: false });
DeliveryNote.hasMany(LeadtimeDelivery, { as: 'items', foreignKey: 'deliveryNoteId', constraints: false });
DeliveryNote.hasMany(DeliveryLog, { as: 'logs', foreignKey: 'deliveryNoteId', constraints: false });
DeliveryStop.belongsTo(Location, { as: 'destination', foreignKey: 'destinationId', constraints: false });
DeliveryStop.hasMany(LeadtimeDelivery, { as: 'items', foreignKey: 'stopId', constraints: false });
LeadtimeDelivery.belongsTo(DeliveryNote, { as: 'deliveryNote', foreignKey: 'deliveryNoteId', constraints: false });
LeadtimeDelivery.belongsTo(DeliveryStop, { as: 'stop', foreignKey: 'stopId', constraints: false });

DeliveryNote.hasMany(TruckPosition, { as: 'positions', foreignKey: 'deliveryNoteId', constraints: false });

module.exports = { DeliveryNote, DeliveryStop, DeliveryLog, TruckPosition };