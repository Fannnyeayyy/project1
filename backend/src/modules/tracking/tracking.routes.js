/**
 * tracking.routes.js — data pendukung Order Tracking untuk admin & staff.
 *   GET /api/tracking/drivers   → daftar akun driver (untuk dipilih admin)
 *   GET /api/tracking/:id       → 1 pengiriman lengkap dengan riwayat (timeline)
 */
const express = require('express');
const router = express.Router();
const User = require('../../models/user.model');
const { LeadtimeDelivery } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { TrackingLog } = require('../../models/tracking.model');
const { includeTracking } = require('../detail/detail.repository');

router.get('/drivers', async (req, res) => {
  try {
    const rows = await User.findAll({ where: { role: 'driver' }, attributes: ['id', 'username'], order: [['username', 'ASC']] });
    res.json({ success: true, data: rows });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const row = await LeadtimeDelivery.findByPk(req.params.id, {
      include: [
        { model: Brand, attributes: ['id', 'name'] },
        { model: SubBrand, attributes: ['id', 'name'] },
        { model: Product, attributes: ['id', 'name', 'qtyPerCarton'] },
        ...includeTracking,
        { model: TrackingLog, as: 'logs' },
      ],
      order: [[{ model: TrackingLog, as: 'logs' }, 'createdAt', 'ASC'], [{ model: TrackingLog, as: 'logs' }, 'id', 'ASC']],
    });
    if (!row) return res.status(404).json({ success: false, message: 'Pengiriman tidak ditemukan' });
    res.json({ success: true, data: row });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
