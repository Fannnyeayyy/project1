/**
 * server.js
 * Bootstrap server — import semua model agar Sequelize
 * bisa sync tabel ke database, lalu jalankan Express.
 * alter: true — kolom baru otomatis ditambahkan, data tidak hilang.
 * Untuk drop kolom: ubah di model lalu reset manual sekali pakai force: true.
 */
require('dotenv').config();
const app = require('./app.js');
const sequelize = require('./config/database');

require('./models/master-table.model');
require('./models/detail.model');
require('./models/tracking.model');
require('./models/stockMovement.model'); // Kartu Stok
require('./models/vehicle.model'); // Armada
require('./models/deliveryNote.model'); // Surat Jalan
const { ensureTrackingColumns } = require('./utils/tracking.util');

const PORT = process.env.PORT || 3000;

const User = require('./models/user.model');

// Kolom tracking ditambahkan dulu ke tabel lama (kalau belum ada), baru sync membuat tabel baru (locations, tracking_logs)
ensureTrackingColumns(sequelize).then(() => sequelize.sync({ alter: false })).then(async () => {
  console.log('[DB] Database synced');
  // Role lama 'user' → 'staff' (sekali jalan, aman diulang)
  const [moved] = await User.update({ role: 'staff' }, { where: { role: 'user' } });
  if (moved) console.log(`[DB] ${moved} akun role 'user' diubah jadi 'staff'`);
  app.listen(PORT, () => {
    console.log(`[SERVER] Running at http://localhost:${PORT}`);
    console.log(`\n[AUTH]`);
    console.log(`  POST /api/auth/register`);
    console.log(`  POST /api/auth/login`);
    console.log(`  GET  /api/auth/me`);
    console.log(`\n[MASTER TABLE]`);
    console.log(`  GET/POST /api/master-table/`);
    console.log(`  GET/POST /api/master-table/sub-brand`);
    console.log(`  GET/POST /api/master-table/product`);
    console.log(`\n[DETAIL]`);
    console.log(`  GET/POST /api/detail/leadtime`);
    console.log(`  GET/POST /api/detail/service-level`);
    console.log(`  GET      /api/detail/service-level/sales-per-brand`);
    console.log(`  GET/POST /api/detail/stock-distributor`);
    console.log(`  GET/POST /api/detail/forecast`);
    console.log(`\n[ORDER TRACKING]`);
    console.log(`  GET/POST /api/location`);
    console.log(`  GET/POST /api/vehicle (Armada)`);
    console.log(`  GET/POST /api/tracking (Surat Jalan) · PUT /:id/assign · POST /:id/cancel · POST /:id/fm · GET /kpi/drivers`);
    console.log(`  GET      /api/driver/sj · /api/driver/kpi · POST /api/driver/sj/:id/step · /issue · /eta · /fm`);
  });
}).catch(err => {
  console.error('[ERROR] Database sync failed:', err);
});