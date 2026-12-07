const express = require('express');
const cors = require('cors');
const { activityLogger } = require('./middlewares/activityLog.middleware');
const auth = require('./middlewares/auth.middleware');
const { allowRoles } = require('./middlewares/role.middleware');
const app = express();

// Hanya frontend yang terdaftar di .env (CORS_ORIGIN) yang boleh memanggil API ini
// Spasi, tanda kutip, dan "/" di belakang dibersihkan otomatis supaya tidak salah cocok
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim().replace(/^["']|["']$/g, '').replace(/\/$/g, ''))
  .filter(Boolean);
console.log('[CORS] Frontend yang diizinkan:', allowedOrigins.join(', '));
app.use(cors({ origin: allowedOrigins }));
// Batas 12 MB: driver bisa mengirim sampai 3 foto (base64) sekaligus
app.use(express.json({ limit: '12mb' }));
// Foto bukti pengiriman: http://localhost:3000/uploads/tracking/<nama-file>
app.use('/uploads', express.static(require('./utils/upload.util').UPLOAD_ROOT));

// Catat otomatis setiap tambah / edit / hapus yang berhasil
app.use(activityLogger);

app.use('/api/auth', require('./modules/auth/auth.routes'));
// Data Master Table & Detail: hanya admin & staff (driver tidak boleh).
// Tambah / edit / hapus tetap dibatasi admin di masing-masing route.
const adminOrStaff = [auth, allowRoles('admin', 'staff')];
app.use('/api/master-table', adminOrStaff, require('./modules/master-table/master.routes'));
app.use('/api/detail/product-performance', adminOrStaff, require('./modules/detail/productPerformance.routes'));
app.use('/api/detail', adminOrStaff, require('./modules/detail/detail.routes'));
// Order Tracking: master lokasi & data tracking (admin + staff), halaman driver (driver saja)
app.use('/api/location', adminOrStaff, require('./modules/tracking/location.routes'));
app.use('/api/vehicle', adminOrStaff, require('./modules/tracking/vehicle.routes'));
app.use('/api/tracking', adminOrStaff, require('./modules/tracking/tracking.routes'));
app.use('/api/driver', auth, allowRoles('driver'), require('./modules/tracking/driver.routes'));
app.use('/api/activity-log', require('./modules/activity-log/activityLog.routes'));

module.exports = app;