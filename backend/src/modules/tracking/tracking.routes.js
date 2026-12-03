/**
 * tracking.routes.js — halaman Order Tracking (admin kelola, staff lihat).
 *   GET  /api/tracking                    → semua pengiriman ber-driver (filter: direction, status, driverId)
 *   GET  /api/tracking/drivers            → daftar akun driver
 *   GET  /api/tracking/stock/:productId   → stok gudang: tersedia, sudah dipesan outbound lain, bebas
 *   GET  /api/tracking/:id                → 1 pengiriman lengkap dengan riwayat (timeline)
 *   POST /api/tracking                    → buat pengiriman baru (admin)          [inbound / outbound]
 *   POST /api/tracking/:id/cancel         → batalkan pengiriman (admin)           { note }
 */
const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const admin = require('../../middlewares/admin.middleware');
const User = require('../../models/user.model');
const { LeadtimeDelivery } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { Location, TrackingLog } = require('../../models/tracking.model');
const repo = require('../detail/detail.repository');
const { DIRECTIONS, ACTIVE_STATUS } = require('../../utils/tracking.util');

const ACCOUNTS = ['indomaret', 'alfamart', 'mt', 'gt'];
const fail = (res, code, message, errors) => res.status(code).json({ success: false, message, errors });
const pad = (n) => String(n).padStart(2, '0');
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const fullInclude = [
  { model: Brand, attributes: ['id', 'name'] },
  { model: SubBrand, attributes: ['id', 'name'] },
  { model: Product, attributes: ['id', 'name', 'qtyPerCarton'] },
  ...repo.includeTracking,
];
const withLogs = {
  include: [...fullInclude, { model: TrackingLog, as: 'logs' }],
  order: [[{ model: TrackingLog, as: 'logs' }, 'createdAt', 'ASC'], [{ model: TrackingLog, as: 'logs' }, 'id', 'ASC']],
};

router.get('/', async (req, res) => {
  try {
    const where = { trackingStep: { [Op.ne]: null } };
    if (DIRECTIONS[req.query.direction]) where.direction = req.query.direction;
    if (req.query.status) where.status = req.query.status;
    if (req.query.driverId) where.driverId = parseInt(req.query.driverId);
    const rows = await LeadtimeDelivery.findAll({ where, include: fullInclude, order: [['createdAt', 'DESC'], ['id', 'DESC']] });
    res.json({ success: true, data: rows });
  } catch (e) { fail(res, 500, e.message); }
});

router.get('/drivers', async (req, res) => {
  try {
    const rows = await User.findAll({ where: { role: 'driver' }, attributes: ['id', 'username'], order: [['username', 'ASC']] });
    res.json({ success: true, data: rows });
  } catch (e) { fail(res, 500, e.message); }
});

router.get('/stock/:productId', async (req, res) => {
  try {
    res.json({ success: true, data: await repo.stockInfo(parseInt(req.params.productId)) });
  } catch (e) { fail(res, 500, e.message); }
});

router.get('/:id', async (req, res) => {
  try {
    const row = await LeadtimeDelivery.findByPk(req.params.id, withLogs);
    if (!row) return fail(res, 404, 'Pengiriman tidak ditemukan');
    res.json({ success: true, data: row });
  } catch (e) { fail(res, 500, e.message); }
});

router.post('/', admin, async (req, res) => {
  try {
    const b = req.body;
    const errors = {};
    const dir = DIRECTIONS[b.direction];
    if (!dir) errors.direction = 'Pilih Inbound atau Outbound';
    const qty = parseInt(b.qtyOrder);
    if (isNaN(qty) || qty < 1) errors.qtyOrder = 'Qty minimal 1 karton';
    if (!b.eta || isNaN(new Date(b.eta).getTime())) errors.eta = 'ETA wajib diisi';
    else if (b.eta < todayIso()) errors.eta = 'ETA tidak boleh sebelum hari ini';
    if (b.notes && String(b.notes).length > 500) errors.notes = 'Notes maks 500 karakter';

    const product = b.productId ? await Product.findByPk(b.productId, { include: [{ model: SubBrand }] }) : null;
    if (!product) errors.productId = 'Product wajib dipilih';
    const origin = b.originId ? await Location.findByPk(b.originId) : null;
    const destination = b.destinationId ? await Location.findByPk(b.destinationId) : null;
    if (dir && (!origin || origin.type !== dir.origin)) errors.originId = `Asal harus lokasi ${dir.origin === 'factory' ? 'Factory' : 'Warehouse'}`;
    if (dir && (!destination || destination.type !== dir.destination)) errors.destinationId = `Tujuan harus lokasi ${dir.destination === 'warehouse' ? 'Warehouse' : 'Customer'}`;
    const driver = b.driverId ? await User.findByPk(b.driverId) : null;
    if (!driver || driver.role !== 'driver') errors.driverId = 'Driver wajib dipilih';

    // Inbound: channel dipilih admin · Outbound: channel mengikuti customer tujuan
    const account = b.direction === 'outbound' ? destination?.account : b.account;
    if (b.direction === 'inbound' && !ACCOUNTS.includes(account)) errors.account = 'Channel wajib dipilih';
    if (b.direction === 'outbound' && destination && !ACCOUNTS.includes(account)) errors.destinationId = 'Customer ini belum punya channel';

    if (Object.keys(errors).length) return fail(res, 422, Object.values(errors)[0], errors);

    // Outbound: stok bebas (tersedia − dipesan pengiriman lain yang belum dimuat) harus cukup
    if (b.direction === 'outbound') {
      const info = await repo.stockInfo(product.id);
      if (info.free < qty) {
        return fail(res, 422, `Stok tidak cukup: tersedia ${info.available} karton, ${info.reserved} sudah dipesan pengiriman lain, sisa ${info.free}`, { qtyOrder: `Maksimal ${info.free} karton` });
      }
    }

    const record = await repo.createLeadtime({
      direction: b.direction, account,
      brandId: product.sub_brand.brandId, subBrandId: product.subBrandId, productId: product.id,
      qtyOrder: qty, eta: b.eta, tanggalKeluarPabrik: todayIso(),
      originId: origin.id, destinationId: destination.id, driverId: driver.id,
      notes: b.notes ? String(b.notes).trim() : null,
    }, req.user);
    const fresh = await LeadtimeDelivery.findByPk(record.id, withLogs);
    res.status(201).json({ success: true, message: `Pengiriman ${dir.label} dibuat, ditugaskan ke ${driver.username}`, data: fresh });
  } catch (e) { fail(res, 400, e.message); }
});

router.post('/:id/cancel', admin, async (req, res) => {
  try {
    const row = await LeadtimeDelivery.findByPk(req.params.id);
    if (!row || !row.trackingStep) return fail(res, 404, 'Pengiriman tidak ditemukan');
    if (!ACTIVE_STATUS.includes(row.status)) return fail(res, 400, `Pengiriman sudah ${row.status}`);
    const note = String(req.body.note || '').trim();
    if (!note) return fail(res, 422, 'Alasan pembatalan wajib diisi');
    if (note.length > 500) return fail(res, 422, 'Alasan maks 500 karakter');

    // Outbound yang sudah dimuat → stok dikembalikan ke batch asalnya
    let restored = '';
    if (row.direction === 'outbound' && row.stockApplied) {
      const batches = JSON.parse(row.stockBatches || '[]');
      await repo.restoreStock(row, batches, req.user);
      const qty = batches.reduce((a, x) => a + x.qty, 0);
      if (qty) restored = ` · ${qty} karton dikembalikan ke stok gudang`;
      await row.update({ stockApplied: false, stockBatches: null });
    }
    await row.update({ status: 'Cancelled', notes: note });
    await repo.logTracking(row.id, req.user, { event: 'cancel', step: row.trackingStep, label: 'Cancelled', note: note + restored });

    const fresh = await LeadtimeDelivery.findByPk(row.id, withLogs);
    res.json({ success: true, message: `Pengiriman dibatalkan${restored}`, data: fresh });
  } catch (e) { fail(res, 400, e.message); }
});

module.exports = router;