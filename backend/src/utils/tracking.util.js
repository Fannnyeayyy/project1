/**
 * tracking.util.js
 * Tahapan Order Tracking + migrasi kecil supaya database lama otomatis punya kolom baru.
 *
 * Alur (sesuai flowchart distribusi & delivery driver):
 *   1 Order Created          → admin membuat pengiriman & memilih driver   (status On Process)
 *   2 Loaded & Verified      → driver isi no. surat jalan & qty dimuat
 *   3 On the Way             → driver berangkat
 *   4 Arrived (Check In)     → driver sampai di tujuan
 *   5 Unloading & Inspection → bongkar, isi qty baik & qty rusak/kurang
 *   6 Completed (Check Out)  → selesai, status Delivered, stok gudang bertambah (qty baik)
 *   Report Issue → status Delayed (driver tetap bisa lanjut ke tahap berikutnya)
 *
 * Arah pengiriman:
 *   inbound  : Pabrik → Gudang Distributor. Stok bertambah saat tahap 6 (qty diterima baik).
 *   outbound : Gudang Distributor → Customer. Stok berkurang FEFO saat tahap 2 (qty dimuat).
 *              Dibatalkan setelah dimuat → stok dikembalikan ke batch asalnya.
 */
const STEPS = [
  { no: 1, key: 'created',   label: 'Order Created' },
  { no: 2, key: 'loaded',    label: 'Loaded & Verified' },
  { no: 3, key: 'on_the_way', label: 'On the Way' },
  { no: 4, key: 'arrived',   label: 'Arrived (Check In)' },
  { no: 5, key: 'inspected', label: 'Unloading & Inspection' },
  { no: 6, key: 'done',      label: 'Completed (Check Out)' },
];
const LAST_STEP = STEPS.length;
const stepLabel = (no) => STEPS.find((s) => s.no === Number(no))?.label || `Step ${no}`;

const LOCATION_TYPES = ['factory', 'warehouse', 'customer'];
const DIRECTIONS = {
  inbound:  { origin: 'factory',   destination: 'warehouse', label: 'Inbound' },
  outbound: { origin: 'warehouse', destination: 'customer',  label: 'Outbound' },
};
const ACTIVE_STATUS = ['On Process', 'Delayed'];

// Tambah kolom baru ke tabel lama kalau belum ada (database lama, tanpa seed ulang)
const ensureTrackingColumns = async (sequelize) => {
  const { DataTypes } = require('sequelize');
  const qi = sequelize.getQueryInterface();
  const NEW_COLS = {
    leadtime_deliveries: {
      direction:     { type: DataTypes.STRING, allowNull: false, defaultValue: 'inbound' },
      originId:      { type: DataTypes.INTEGER, allowNull: true },
      destinationId: { type: DataTypes.INTEGER, allowNull: true },
      driverId:      { type: DataTypes.INTEGER, allowNull: true },
      trackingStep:  { type: DataTypes.INTEGER, allowNull: true },
      shipmentNo:    { type: DataTypes.STRING, allowNull: true },
      qtyLoaded:     { type: DataTypes.INTEGER, allowNull: true },
      qtyReceived:   { type: DataTypes.INTEGER, allowNull: true },
      qtyDamaged:    { type: DataTypes.INTEGER, allowNull: true },
      stockApplied:  { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      stockBatches:  { type: DataTypes.TEXT, allowNull: true },
      receivedBy:    { type: DataTypes.STRING, allowNull: true },
    },
    tracking_logs: {
      photos:    { type: DataTypes.TEXT, allowNull: true },
      latitude:  { type: DataTypes.DECIMAL(10, 7), allowNull: true },
      longitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
      accuracy:  { type: DataTypes.INTEGER, allowNull: true },
    },
  };
  for (const [table, cols] of Object.entries(NEW_COLS)) {
    let existing;
    try { existing = await qi.describeTable(table); } catch { continue; } // tabel belum ada → dibuat oleh sync
    const added = [];
    for (const [name, def] of Object.entries(cols)) {
      if (!existing[name]) { await qi.addColumn(table, name, def); added.push(name); }
    }
    if (added.length) console.log(`[DB] Kolom baru ditambahkan ke ${table}: ${added.join(', ')}`);
  }
};

module.exports = { STEPS, LAST_STEP, stepLabel, LOCATION_TYPES, DIRECTIONS, ACTIVE_STATUS, ensureTrackingColumns };