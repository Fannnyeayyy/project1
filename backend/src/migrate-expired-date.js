/**
 * migrate-leadtime-status.js
 * Status leadtime sekarang hanya: Delivered, Delayed, Cancelled.
 * Script ini mengubah data lama yang masih berstatus "Pending" / "In Transit".
 *
 * Cek dulu jumlahnya (tidak mengubah apa pun):
 *   node src/migrate-leadtime-status.js
 * Ubah semuanya ke status tertentu:
 *   node src/migrate-leadtime-status.js Delayed
 *
 * Catatan: script ini sengaja TIDAK membuat stok otomatis walaupun diubah ke "Delivered".
 */
const sequelize = require('./config/database');

const OLD = ['Pending', 'In Transit'];
const ALLOWED = ['Delivered', 'Delayed', 'Cancelled'];

(async () => {
  sequelize.options.logging = false;
  const target = process.argv[2];
  try {
    const [rows] = await sequelize.query(
      `SELECT status, COUNT(*) AS jumlah FROM leadtime_deliveries
       WHERE status IN (?, ?) AND deletedAt IS NULL GROUP BY status`,
      { replacements: OLD },
    );
    if (rows.length === 0) {
      console.log('Tidak ada data berstatus Pending / In Transit. Tidak perlu diubah.');
      return;
    }
    rows.forEach((r) => console.log(`  ${r.status}: ${r.jumlah} data`));

    if (!target) {
      console.log(`\nUntuk mengubahnya, jalankan dengan status tujuan, contoh:\n  node src/migrate-leadtime-status.js Delayed\nPilihan: ${ALLOWED.join(', ')}`);
      return;
    }
    if (!ALLOWED.includes(target)) {
      console.log(`Status "${target}" tidak dikenal. Pilihan: ${ALLOWED.join(', ')}`);
      process.exitCode = 1;
      return;
    }
    const [, meta] = await sequelize.query(
      `UPDATE leadtime_deliveries SET status = ?, updatedAt = CURRENT_TIMESTAMP
       WHERE status IN (?, ?) AND deletedAt IS NULL`,
      { replacements: [target, ...OLD] },
    );
    console.log(`\nBerhasil: ${meta?.changes ?? 'semua'} data diubah menjadi "${target}".`);
  } catch (e) {
    console.error('Gagal:', e.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
})();