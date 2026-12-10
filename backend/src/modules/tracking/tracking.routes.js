/**
 * tracking.routes.js — halaman Order Tracking: SURAT JALAN (admin kelola, staff lihat)
 *   GET  /api/tracking                    → daftar SJ (filter: direction, status, driverId, from=YYYY-MM-DD)
 *   GET  /api/tracking/live               → Live Map: SJ aktif + posisi terakhir truk + jejak GPS + lokasi yang punya titik peta
 *   GET  /api/tracking/drivers            → akun driver + SJ yang sedang dipegang (busy)
 *   GET  /api/tracking/stock/:productId   → stok gudang: tersedia, sudah dipesan SJ lain, bebas
 *   GET  /api/tracking/kpi/drivers        → KPI driver (from, to = YYYY-MM-DD, tanggal SJ selesai)
 *   GET  /api/tracking/:id                → 1 SJ lengkap: tujuan, semua SKU, riwayat
 *   POST /api/tracking                    → buat SJ Sell Out (admin)  { driverId, vehicleId, notes, stops: [...] }
 *   PUT  /api/tracking/:id/assign         → pilih / ganti driver & truk sebelum SJ diterima (admin)  { driverId, vehicleId }
 *   POST /api/tracking/:id/cancel         → batalkan SJ (admin)  { note }
 *   POST /api/tracking/:id/fm             → putuskan force majeure (admin)  { approve: true|false, note }
 * SJ Sell In dibuat otomatis dari pesanan Leadtime (lihat sj.service.js).
 */
const express = require('express');
const router = express.Router();
const admin = require('../../middlewares/admin.middleware');
const repo = require('../detail/detail.repository');
const sj = require('./sj.service');

const fail = (res, e) => res.status(e.code || 500).json({ success: false, message: e.message, errors: e.errors });

router.get('/', async (req, res) => {
  try { res.json({ success: true, data: await sj.list(req.query) }); } catch (e) { fail(res, e); }
});

router.get('/live', async (req, res) => {
  try { res.json({ success: true, data: await sj.liveMap() }); } catch (e) { fail(res, e); }
});

router.get('/drivers', async (req, res) => {
  try {
    res.json({ success: true, data: await sj.driversWithLoad() }); // + busy: SJ yang sedang dipegang (1 driver = 1 SJ)
  } catch (e) { fail(res, e); }
});

router.get('/stock/:productId', async (req, res) => {
  try { res.json({ success: true, data: await repo.stockInfo(parseInt(req.params.productId)) }); } catch (e) { fail(res, e); }
});

router.get('/kpi/drivers', async (req, res) => {
  try { res.json({ success: true, data: await sj.driverKpi(req.query) }); } catch (e) { fail(res, e); }
});

router.get('/:id', async (req, res) => {
  try {
    const row = await sj.getFull(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Surat jalan tidak ditemukan' });
    res.json({ success: true, data: row });
  } catch (e) { fail(res, e); }
});

router.post('/', admin, async (req, res) => {
  try {
    const note = await sj.createSellOut(req.body, req.user);
    res.status(201).json({ success: true, message: `Surat jalan ${note.sjNo} dibuat, ditugaskan ke ${note.driver?.username}`, data: note });
  } catch (e) { fail(res, e); }
});

router.put('/:id/assign', admin, async (req, res) => {
  try {
    const note = await sj.assignDriver(req.params.id, req.body, req.user);
    res.json({ success: true, message: `Driver ${note.driver?.username} ditugaskan ke ${note.sjNo}`, data: note });
  } catch (e) { fail(res, e); }
});

router.post('/:id/cancel', admin, async (req, res) => {
  try {
    const { note, restored } = await sj.cancelSJ(req.params.id, req.body.note, req.user);
    res.json({ success: true, message: `Surat jalan dibatalkan${restored ? ` · ${restored} karton kembali ke stok` : ''}`, data: note });
  } catch (e) { fail(res, e); }
});

router.post('/:id/fm', admin, async (req, res) => {
  try {
    const note = await sj.decideFM(req.params.id, req.body, req.user);
    res.json({ success: true, message: `Force majeure ${note.sjNo} ${note.fmStatus === 'approved' ? 'disetujui' : 'ditolak'}`, data: note });
  } catch (e) { fail(res, e); }
});

module.exports = router;