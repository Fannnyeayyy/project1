/**
 * location.routes.js — Master Lokasi (Pabrik, Gudang Distributor, Customer) untuk Order Tracking.
 * GET boleh admin & staff, tambah / edit / hapus hanya admin.
 */
const express = require('express');
const router = express.Router();
const admin = require('../../middlewares/admin.middleware');
const { validate, rules } = require('../../middlewares/validators');
const { Location } = require('../../models/tracking.model');

const FIELDS = ['name', 'type', 'account', 'address', 'city', 'pic', 'phone'];
const pickFields = (body) => {
  const out = {};
  for (const f of FIELDS) out[f] = typeof body[f] === 'string' ? body[f].trim() || null : body[f] ?? null;
  if (out.type !== 'customer') out.account = null; // channel hanya untuk customer
  return out;
};

router.get('/', async (req, res) => {
  try {
    const where = {};
    if (req.query.type) where.type = req.query.type;
    const rows = await Location.findAll({ where, order: [['type', 'ASC'], ['name', 'ASC']] });
    res.json({ success: true, data: rows });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post('/', admin, validate(rules.location), async (req, res) => {
  try {
    const row = await Location.create(pickFields(req.body));
    res.status(201).json({ success: true, message: 'Lokasi berhasil ditambahkan', data: row });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
});

router.put('/:id', admin, validate(rules.location), async (req, res) => {
  try {
    const row = await Location.findByPk(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Lokasi tidak ditemukan' });
    await row.update(pickFields(req.body));
    res.json({ success: true, message: 'Lokasi berhasil diupdate', data: row });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
});

// Soft delete: pengiriman lama yang memakai lokasi ini tetap bisa menampilkan alamatnya
router.delete('/:id', admin, async (req, res) => {
  try {
    const n = await Location.destroy({ where: { id: req.params.id } });
    if (!n) return res.status(404).json({ success: false, message: 'Lokasi tidak ditemukan' });
    res.json({ success: true, message: 'Lokasi berhasil dihapus' });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
});

module.exports = router;
