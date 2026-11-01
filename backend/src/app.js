const express = require('express');
const cors = require('cors');
const { activityLogger } = require('./middlewares/activityLog.middleware');
const app = express();

// Hanya frontend yang terdaftar di .env (CORS_ORIGIN) yang boleh memanggil API ini
// Spasi, tanda kutip, dan "/" di belakang dibersihkan otomatis supaya tidak salah cocok
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim().replace(/^["']|["']$/g, '').replace(/\/$/g, ''))
  .filter(Boolean);
console.log('[CORS] Frontend yang diizinkan:', allowedOrigins.join(', '));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// Catat otomatis setiap tambah / edit / hapus yang berhasil
app.use(activityLogger);

app.use('/api/auth', require('./modules/auth/auth.routes'));
app.use('/api/master-table', require('./modules/master-table/master.routes'));
app.use('/api/detail/product-performance', require('./modules/detail/productPerformance.routes'));
app.use('/api/detail', require('./modules/detail/detail.routes'));
app.use('/api/coverage', require('./modules/coverage/coverage.routes'));
app.use('/api/activity-log', require('./modules/activity-log/activityLog.routes'));

module.exports = app;