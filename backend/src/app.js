/**
 * app.js
 * Entry point konfigurasi Express.
 * Di sini semua middleware global (cors, json parser, activity log) dan
 * routing utama didaftarkan. Tambahkan route baru di sini.
 */
const express = require('express');
const cors = require('cors');
const { activityLogger } = require('./middlewares/activityLog.middleware');
const app = express();

// Hanya frontend yang terdaftar di .env (CORS_ORIGIN) yang boleh memanggil API ini
app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(','),
}));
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