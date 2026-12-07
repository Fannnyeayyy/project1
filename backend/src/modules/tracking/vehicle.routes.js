/**
 * vehicle.routes.js — Master ARMADA (truk distributor).
 *   GET    /api/vehicle        → semua truk + SJ aktif yang sedang memakainya (busy) — admin & staff
 *   POST   /api/vehicle        → tambah truk  { plate, type, capacity, notes }        — admin
 *   PUT    /api/vehicle/:id    → ubah truk                                            — admin
 *   DELETE /api/vehicle/:id    → hapus truk (ditolak kalau sedang dipakai SJ aktif)   — admin
 * Aturan: no. polisi unik · kapasitas 1–5.000 karton · truk yang sedang jalan tidak boleh diganti plat /
 * dikecilkan di bawah muatannya.
 */
const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const admin = require('../../middlewares/admin.middleware');
const { Vehicle } = require('../../models/vehicle.model');
const { DeliveryNote } = require('../../models/deliveryNote.model');
const { LeadtimeDelivery } = require('../../models/detail.model');
const { ACTIVE_SJ_STATUS, VEHICLE_TYPES } = require('../../utils/tracking.util');

const fail = (res, e, code = 400) => res.status(e.code || code).json({ success: false, message: e.message, errors: e.errors });
const err = (message, code = 400, errors) => Object.assign(new Error(message), { code, errors });

// SJ aktif per truk + muatannya (karton)
const activeLoads = async () => {
  const notes = await DeliveryNote.findAll({
    where: { status: { [Op.in]: ACTIVE_SJ_STATUS }, vehicleId: { [Op.ne]: null } },
    attributes: ['id', 'sjNo', 'vehicleId', 'trackingStep'],
    include: [{ model: LeadtimeDelivery, as: 'items', attributes: ['qtyOrder'] }],
  });
  return new Map(notes.map((n) => [n.vehicleId, { id: n.id, sjNo: n.sjNo, trackingStep: n.trackingStep, load: n.items.reduce((a, x) => a + x.qtyOrder, 0) }]));
};

const readBody = async (body, id = 0) => {
  const errors = {};
  const plate = String(body.plate || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const type = String(body.type || '').trim();
  const capacity = parseInt(body.capacity);
  if (!plate) errors.plate = 'No. polisi wajib diisi';
  else if (plate.length > 15) errors.plate = 'No. polisi maksimal 15 karakter';
  else if (await Vehicle.findOne({ where: { plate, id: { [Op.ne]: id } } })) errors.plate = `${plate} sudah terdaftar`;
  if (!VEHICLE_TYPES[type]) errors.type = 'Pilih jenis truk';
  if (isNaN(capacity) || capacity < 1 || capacity > 5000) errors.capacity = 'Kapasitas 1–5.000 karton';
  if (Object.keys(errors).length) throw err(Object.values(errors)[0], 422, errors);
  return { plate, type, capacity, notes: String(body.notes || '').trim().slice(0, 200) || null };
};

router.get('/', async (req, res) => {
  try {
    const [rows, busy] = await Promise.all([Vehicle.findAll({ order: [['capacity', 'DESC'], ['plate', 'ASC']] }), activeLoads()]);
    res.json({ success: true, data: rows.map((v) => ({ ...v.toJSON(), busy: busy.get(v.id) || null })), types: VEHICLE_TYPES });
  } catch (e) { fail(res, e, 500); }
});

router.post('/', admin, async (req, res) => {
  try {
    const row = await Vehicle.create(await readBody(req.body));
    res.status(201).json({ success: true, message: `Truk ${row.plate} ditambahkan`, data: row });
  } catch (e) { fail(res, e); }
});

router.put('/:id', admin, async (req, res) => {
  try {
    const row = await Vehicle.findByPk(req.params.id);
    if (!row) throw err('Truk tidak ditemukan', 404);
    const data = await readBody(req.body, row.id);
    const busy = (await activeLoads()).get(row.id);
    if (busy && data.plate !== row.plate) throw err(`Truk sedang dipakai ${busy.sjNo} — no. polisi tidak bisa diganti sampai SJ selesai`);
    if (busy && data.capacity < busy.load) throw err(`Truk sedang membawa ${busy.load} karton (${busy.sjNo}) — kapasitas tidak bisa di bawah itu`);
    await row.update(data);
    res.json({ success: true, message: `Truk ${row.plate} diupdate`, data: row });
  } catch (e) { fail(res, e); }
});

router.delete('/:id', admin, async (req, res) => {
  try {
    const row = await Vehicle.findByPk(req.params.id);
    if (!row) throw err('Truk tidak ditemukan', 404);
    const busy = (await activeLoads()).get(row.id);
    if (busy) throw err(`Truk ${row.plate} sedang dipakai ${busy.sjNo} — tunggu sampai selesai`);
    await row.destroy();
    res.json({ success: true, message: `Truk ${row.plate} dihapus` });
  } catch (e) { fail(res, e); }
});

module.exports = router;
