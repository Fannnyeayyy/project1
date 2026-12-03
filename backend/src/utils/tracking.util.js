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
const ACTIVE_STATUS = ['On Process', 'Delayed'];

// Tambah kolom tracking ke tabel leadtime_deliveries kalau belum ada (database lama, tanpa seed ulang)
const ensureTrackingColumns = async (sequelize) => {
  const { DataTypes } = require('sequelize');
  const qi = sequelize.getQueryInterface();
  const table = 'leadtime_deliveries';
  let cols;
  try { cols = await qi.describeTable(table); } catch { return; } // tabel belum ada → dibuat oleh sync
  const NEW_COLS = {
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
  };
  const added = [];
  for (const [name, def] of Object.entries(NEW_COLS)) {
    if (!cols[name]) { await qi.addColumn(table, name, def); added.push(name); }
  }
  if (added.length) console.log(`[DB] Kolom tracking ditambahkan ke ${table}: ${added.join(', ')}`);
};

module.exports = { STEPS, LAST_STEP, stepLabel, LOCATION_TYPES, ACTIVE_STATUS, ensureTrackingColumns };
