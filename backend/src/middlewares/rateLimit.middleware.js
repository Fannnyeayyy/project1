/**
 * rateLimit.middleware.js
 * Batasi percobaan login untuk mencegah brute force (menebak password berulang-ulang).
 * Maksimal 5 kali login GAGAL per 15 menit per alamat IP. Login yang berhasil tidak dihitung.
 */
const { rateLimit } = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' },
});

module.exports = { loginLimiter };
