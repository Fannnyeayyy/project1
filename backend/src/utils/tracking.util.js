/**
 * tracking.util.js
 * Tahapan Surat Jalan (SJ) + migrasi kecil supaya database lama otomatis punya kolom baru.
 *
 * Alur 1 SJ (1 truk, 1 driver, banyak SKU):
 *   1 SJ Created            → Sell In: otomatis dari Leadtime · Sell Out: dibuat admin. Admin memilih driver.
 *   2 Accepted by Driver    → driver memeriksa isi SJ lalu menerima ("ini SJ saya"). 1 driver = 1 SJ aktif.
 *   3 Loaded                → driver isi qty dimuat per SKU
 *   4 SJ Verified           → barang di truk dicocokkan dengan SJ bersama petugas gudang
 *   5 On The Way            → Sell Out: stok gudang berkurang FEFO per SKU
 *   6 Arrived (Check In)    → per tujuan (multi-drop: tiap stop), lokasi GPS disimpan
 *   7 Unloading & Inspection→ per SKU: diterima baik, kurang (tanggung jawab driver), rusak (Lose Sales) + nama penerima
 *                              masih ada tujuan lain → kembali ke 5 (On The Way ke stop berikutnya)
 *   8 Completed             → Delivered / Delivered - Short. Sell In: stok gudang bertambah sebesar qty baik
 *   Report Issue → status Delayed (driver tetap bisa lanjut)
 *
 * direction: inbound = Sell In (Pabrik → Gudang) · outbound = Sell Out (Gudang → Customer)
 */
const STEPS = [
  { no: 1, key: 'created',   label: 'SJ Created' },
  { no: 2, key: 'accepted',  label: 'Accepted by Driver' },
  { no: 3, key: 'loaded',    label: 'Loaded' },
  { no: 4, key: 'verified',  label: 'SJ Verified' },
  { no: 5, key: 'on_the_way', label: 'On The Way' },
  { no: 6, key: 'arrived',   label: 'Arrived (Check In)' },
  { no: 7, key: 'inspected', label: 'Unloading & Inspection' },
  { no: 8, key: 'done',      label: 'Completed' },
];
const LAST_STEP = STEPS.length;
const stepLabel = (no) => STEPS.find((s) => s.no === Number(no))?.label || `Step ${no}`;

// Jenis truk & kapasitas default (karton). Perkiraan: 1 karton ±0,02 m³, ±85% ruang bak terpakai;
// kosmetik ringan, jadi yang membatasi biasanya volume, bukan berat. Bisa diubah per truk di Master Trucks.
const VEHICLE_TYPES = {
  'Wingbox':   { capacity: 1900, use: 'Sell In' },   // ±45 m³ · 16 ton
  'Fuso':      { capacity: 850,  use: 'Sell In' },   // ±20 m³ · 7 ton
  'CDD':       { capacity: 450,  use: 'Sell Out' },  // ±10 m³ · 4 ton
  'CDE':       { capacity: 250,  use: 'Sell Out' },  // ±6 m³ · 2 ton
  'Blind Van': { capacity: 125,  use: 'Sell Out' },  // ±3 m³ · 0,8 ton
};
// Cadangan kalau Master Trucks masih kosong (dipakai untuk menggabung pesanan Sell In)
const TRUCK_CAPACITY = Math.max(...Object.values(VEHICLE_TYPES).map((t) => t.capacity));
// Aturan waktu surat jalan (hari kalender, Minggu ikut dihitung):
//   pesanan hanya untuk HARI INI · ETA = berangkat + ETA_DAYS · lewat ETA & belum check in → Delayed (driver wajib alasan)
//   hari ke-CANCEL_AFTER_DAYS dari berangkat & belum check in → batal otomatis (sudah di jalan → Returning, barang dibawa balik)
const ETA_DAYS = 3;
// Live Map: HP driver mengirim lokasi tiap POSITION_EVERY_MIN menit selama On the Way.
// Lebih lama dari STALE_AFTER_MIN tanpa kiriman → ditandai "lokasi terakhir … lalu" (bukan live).
const POSITION_EVERY_MIN = 10;
const STALE_AFTER_MIN = 25;
const CANCEL_AFTER_DAYS = 10;
// SJ yang masih menahan driver & truk. Returning = batal otomatis, truk sedang membawa barang balik
const ACTIVE_SJ_STATUS = ['On Process', 'Delayed', 'Returning'];
// SJ yang masih bisa jalan ke tujuan (bukan sedang balik)
const RUNNING_SJ_STATUS = ['On Process', 'Delayed'];

const LOCATION_TYPES = ['factory', 'warehouse', 'customer'];
const DIRECTIONS = {
  inbound:  { origin: 'factory',   destination: 'warehouse', label: 'Sell In' },
  outbound: { origin: 'warehouse', destination: 'customer',  label: 'Sell Out' },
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
      deliveryNoteId: { type: DataTypes.INTEGER, allowNull: true },
      stopId:         { type: DataTypes.INTEGER, allowNull: true },
      qtyShort:       { type: DataTypes.INTEGER, allowNull: true },
    },
    delivery_notes: {
      vehicleId: { type: DataTypes.INTEGER, allowNull: true },
      autoCancelled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    locations: {
      latitude:  { type: DataTypes.DECIMAL(10, 7), allowNull: true },
      longitude: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
    },
    stock_movements: {
      deliveryNoteId: { type: DataTypes.INTEGER, allowNull: true },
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

module.exports = {
  STEPS, LAST_STEP, stepLabel, LOCATION_TYPES, DIRECTIONS, ACTIVE_STATUS, ACTIVE_SJ_STATUS, RUNNING_SJ_STATUS,
  TRUCK_CAPACITY, VEHICLE_TYPES, ETA_DAYS, CANCEL_AFTER_DAYS, POSITION_EVERY_MIN, STALE_AFTER_MIN, ensureTrackingColumns,
};