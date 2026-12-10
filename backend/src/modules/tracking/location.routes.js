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
  for (const f of ['latitude', 'longitude']) { // titik peta opsional
    const n = parseFloat(body[f]);
    out[f] = body[f] === '' || body[f] == null || isNaN(n) ? null : n;
  }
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
// Ditolak kalau: pabrik/gudang terakhir (Sell In & Sell Out butuh asal), atau masih dipakai surat jalan aktif
router.delete('/:id', admin, async (req, res) => {
  try {
    const loc = await Location.findByPk(req.params.id);
    if (!loc) return res.status(404).json({ success: false, message: 'Lokasi tidak ditemukan' });
    if (loc.type !== 'customer' && (await Location.count({ where: { type: loc.type } })) <= 1) {
      return res.status(400).json({ success: false, message: `Ini ${loc.type === 'factory' ? 'pabrik' : 'gudang'} satu-satunya — tambahkan yang baru dulu sebelum menghapus` });
    }
    const { Op } = require('sequelize');
    const { DeliveryNote, DeliveryStop } = require('../../models/deliveryNote.model');
    const { ACTIVE_SJ_STATUS } = require('../../utils/tracking.util');
    const active = { status: { [Op.in]: ACTIVE_SJ_STATUS } };
    const stops = await DeliveryStop.findAll({ where: { destinationId: loc.id, status: { [Op.ne]: 'done' } }, attributes: ['deliveryNoteId'] });
    const used = await DeliveryNote.findOne({
      where: { ...active, [Op.or]: [{ originId: loc.id }, { id: { [Op.in]: stops.map((x) => x.deliveryNoteId) } }] },
      attributes: ['sjNo'],
    });
    if (used) return res.status(400).json({ success: false, message: `Lokasi masih dipakai surat jalan ${used.sjNo} yang sedang berjalan` });
    await loc.destroy();
    res.json({ success: true, message: 'Lokasi berhasil dihapus' });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
});

module.exports = router;