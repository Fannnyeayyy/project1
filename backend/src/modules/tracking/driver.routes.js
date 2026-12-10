/**
 * driver.routes.js — API khusus role driver: hanya SURAT JALAN yang ditugaskan ke dirinya.
 *   GET  /api/driver/sj?scope=active|history[&limit=30]   (history: + total semua SJ selesai/batal)
 *   POST /api/driver/sj/:id/step   { step, items: [...], checkerName, receivedBy, note, photos[], latitude, longitude }
 *   POST /api/driver/sj/:id/issue  { note, photos[], latitude, longitude }  → Lapor Kendala (status Delayed)
 *   POST /api/driver/sj/:id/late     { note, photos[] }     → alasan telat (wajib kalau lewat ETA, sebelum bisa lanjut)
 *   POST /api/driver/sj/:id/returned { note, photos[] }     → SJ batal otomatis: barang sudah dibawa balik (stok Sell Out kembali)
 *   POST /api/driver/sj/:id/fm     { note, photos[] }       → ajukan force majeure (diputuskan admin)
 *   POST /api/driver/sj/:id/position { latitude, longitude, accuracy } → posisi truk tiap 10 menit selama On the Way
 *   GET  /api/driver/kpi?days=90   → KPI driver sendiri
 * Tahapan & aturannya ada di sj.service.js.
 */
const express = require('express');
const router = express.Router();
const sj = require('./sj.service');
const { checkPhotos } = require('../../utils/upload.util');

// Lokasi GPS dari HP driver (opsional — kalau izin lokasi ditolak, tetap boleh lanjut)
const readGps = (b) => {
  const lat = parseFloat(b.latitude);
  const lng = parseFloat(b.longitude);
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return {};
  const acc = parseInt(b.accuracy);
  return { latitude: lat, longitude: lng, accuracy: isNaN(acc) ? null : acc };
};
const fail = (res, e) => res.status(e.code || 500).json({ success: false, message: e.message });

router.get('/sj', async (req, res) => {
  try {
    if (req.query.scope !== 'history') return res.json({ success: true, data: await sj.driverList(req.user.id, 'active') });
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 30, 1), 500);
    const [data, total] = await Promise.all([sj.driverList(req.user.id, 'history', limit), sj.driverHistoryTotal(req.user.id)]);
    res.json({ success: true, data, total });
  } catch (e) { fail(res, e); }
});

router.post('/sj/:id/step', async (req, res) => {
  try {
    const photoError = checkPhotos(req.body.photos);
    if (photoError) return res.status(422).json({ success: false, message: photoError });
    const note = await sj.advance(req.params.id, req.user, req.body, readGps(req.body));
    const last = note.logs[note.logs.length - 1];
    res.json({ success: true, message: `${last?.label || 'Tahap'} tersimpan`, data: note });
  } catch (e) { fail(res, e); }
});

router.post('/sj/:id/issue', async (req, res) => {
  try {
    const photoError = checkPhotos(req.body.photos);
    if (photoError) return res.status(422).json({ success: false, message: photoError });
    const note = await sj.reportIssue(req.params.id, req.user, req.body, readGps(req.body));
    res.json({ success: true, message: 'Kendala terkirim ke admin', data: note });
  } catch (e) { fail(res, e); }
});

// Ganti ETA & force majeure: format sama dengan Lapor Kendala
const withPhotos = (fn, message) => async (req, res) => {
  try {
    const photoError = checkPhotos(req.body.photos);
    if (photoError) return res.status(422).json({ success: false, message: photoError });
    const note = await fn(req.params.id, req.user, req.body, readGps(req.body));
    res.json({ success: true, message, data: note });
  } catch (e) { fail(res, e); }
};
// Posisi truk (Live Map) — dipanggil HP driver tiap 10 menit selama On the Way, tidak masuk Activity Log
router.post('/sj/:id/position', async (req, res) => {
  try { res.json({ success: true, data: await sj.recordPosition(Number(req.params.id), req.user, readGps(req.body)) }); } catch (e) { fail(res, e); }
});
router.post('/sj/:id/late', withPhotos(sj.explainDelay, 'Alasan telat tersimpan, kamu bisa lanjut'));
router.post('/sj/:id/returned', withPhotos(sj.returnSJ, 'Barang sudah kembali, surat jalan ditutup'));
router.post('/sj/:id/fm', withPhotos(sj.requestFM, 'Pengajuan force majeure terkirim ke admin'));

router.get('/kpi', async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days) || 90, 1), 365);
    const from = new Date(); from.setDate(from.getDate() - days + 1);
    const pad = (n) => String(n).padStart(2, '0');
    const [row] = await sj.driverKpi({ driverId: req.user.id, from: `${from.getFullYear()}-${pad(from.getMonth() + 1)}-${pad(from.getDate())}` });
    res.json({ success: true, data: { ...row, days } });
  } catch (e) { fail(res, e); }
});

module.exports = router;