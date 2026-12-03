/**
 * driver.routes.js — API khusus role driver (hanya pengiriman yang ditugaskan ke dirinya).
 *   GET  /api/driver/tasks?scope=active|history
 *   POST /api/driver/tasks/:id/step   { step, shipmentNo, qtyLoaded, qtyReceived, receivedBy, note, photos[], latitude, longitude }
 *   POST /api/driver/tasks/:id/issue  { note, photos[] }   → Lapor Kendala (status Delayed)
 * Foto (maks. 3, base64) boleh dilampirkan di setiap tahap & lapor kendala.
 * Tahap 4 (Check In) menyimpan lokasi GPS driver. Tahap 6 (Check Out) wajib isi nama penerima.
 * Outbound: stok gudang dikurangi FEFO saat tahap 2 (Loaded & Verified).
 */
const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { LeadtimeDelivery } = require('../../models/detail.model');
const { Brand, Product } = require('../../models/master-table.model');
const { TrackingLog, Location } = require('../../models/tracking.model');
const { includeTracking, applyStock, logTracking, deductStockFEFO } = require('../detail/detail.repository');
const { LAST_STEP, stepLabel, ACTIVE_STATUS } = require('../../utils/tracking.util');
const { checkPhotos, savePhotos } = require('../../utils/upload.util');

// Lokasi GPS dari HP driver (opsional — kalau izin lokasi ditolak, tetap boleh lanjut)
const readGps = (b) => {
  const lat = parseFloat(b.latitude);
  const lng = parseFloat(b.longitude);
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return {};
  const acc = parseInt(b.accuracy);
  return { latitude: lat, longitude: lng, accuracy: isNaN(acc) ? null : acc };
};

const fail = (res, code, message) => res.status(code).json({ success: false, message });

const taskInclude = [
  { model: Brand, attributes: ['id', 'name'] },
  { model: Product, attributes: ['id', 'name', 'qtyPerCarton'] },
  ...includeTracking,
  { model: TrackingLog, as: 'logs' },
];
const logOrder = [[{ model: TrackingLog, as: 'logs' }, 'createdAt', 'ASC'], [{ model: TrackingLog, as: 'logs' }, 'id', 'ASC']];

const findMyTask = (id, userId) => LeadtimeDelivery.findOne({ where: { id, driverId: userId, trackingStep: { [Op.ne]: null } } });

router.get('/tasks', async (req, res) => {
  try {
    const history = req.query.scope === 'history';
    const rows = await LeadtimeDelivery.findAll({
      where: {
        driverId: req.user.id,
        trackingStep: { [Op.ne]: null },
        status: history ? { [Op.in]: ['Delivered', 'Cancelled'] } : { [Op.in]: ACTIVE_STATUS },
      },
      include: taskInclude,
      order: [history ? ['updatedAt', 'DESC'] : ['eta', 'ASC'], ...logOrder],
      limit: history ? 50 : undefined,
    });
    res.json({ success: true, data: rows });
  } catch (e) { fail(res, 500, e.message); }
});

const toInt = (v) => (v === '' || v === null || v === undefined ? NaN : parseInt(v));

router.post('/tasks/:id/step', async (req, res) => {
  try {
    const task = await findMyTask(req.params.id, req.user.id);
    if (!task) return fail(res, 404, 'Pengiriman tidak ditemukan');
    if (!ACTIVE_STATUS.includes(task.status)) return fail(res, 400, `Pengiriman sudah ${task.status}`);

    const next = task.trackingStep + 1;
    if (next > LAST_STEP) return fail(res, 400, 'Pengiriman sudah selesai');
    // Cegah dobel klik / layar yang belum di-refresh: tahap yang dikirim harus tahap berikutnya
    if (req.body.step !== undefined && toInt(req.body.step) !== next) {
      return fail(res, 409, 'Tahap pengiriman sudah berubah, muat ulang halaman');
    }

    const note = String(req.body.note || '').trim().slice(0, 500) || null;
    const photoError = checkPhotos(req.body.photos);
    if (photoError) return fail(res, 422, photoError);
    const update = { trackingStep: next, status: next === LAST_STEP ? 'Delivered' : 'On Process' };
    let qty = null;

    if (next === 2) { // Dimuat & diverifikasi
      const shipmentNo = String(req.body.shipmentNo || '').trim();
      const qtyLoaded = toInt(req.body.qtyLoaded);
      if (!shipmentNo) return fail(res, 422, 'No. surat jalan wajib diisi');
      if (shipmentNo.length > 50) return fail(res, 422, 'No. surat jalan maks 50 karakter');
      if (isNaN(qtyLoaded) || qtyLoaded < 1) return fail(res, 422, 'Qty dimuat minimal 1');
      if (qtyLoaded > task.qtyOrder) return fail(res, 422, `Qty dimuat tidak boleh lebih dari qty order (${task.qtyOrder})`);
      Object.assign(update, { shipmentNo, qtyLoaded });
      qty = qtyLoaded;
    }

    if (next === LAST_STEP) { // Check Out: bukti serah terima
      const receivedBy = String(req.body.receivedBy || '').trim();
      if (!receivedBy) return fail(res, 422, 'Nama penerima wajib diisi');
      if (receivedBy.length > 100) return fail(res, 422, 'Nama penerima maks 100 karakter');
      update.receivedBy = receivedBy;
    }

    // Outbound: barang keluar gudang saat dimuat → stok berkurang FEFO (expire paling dekat dulu)
    let fefoNote = null;
    if (next === 2 && task.direction === 'outbound') {
      try {
        const dest = await Location.findByPk(task.destinationId, { paranoid: false });
        const used = await deductStockFEFO(task.productId, update.qtyLoaded, {
          user: req.user, leadtimeId: task.id, reference: update.shipmentNo, note: `Outbound to ${dest?.name || 'customer'}`,
        });
        Object.assign(update, { stockApplied: true, stockBatches: JSON.stringify(used) });
        fefoNote = 'FEFO: ' + used.map((u) => `${u.qty} ctn exp ${u.expiredDate}`).join(', ');
      } catch (e) { return fail(res, 409, e.message); }
    }

    if (next === 5) { // Bongkar & pemeriksaan
      const loaded = task.qtyLoaded ?? task.qtyOrder;
      const qtyReceived = toInt(req.body.qtyReceived);
      if (isNaN(qtyReceived) || qtyReceived < 0) return fail(res, 422, 'Qty diterima baik wajib diisi');
      if (qtyReceived > loaded) return fail(res, 422, `Qty diterima tidak boleh lebih dari qty dimuat (${loaded})`);
      const qtyDamaged = loaded - qtyReceived;
      if (qtyDamaged > 0 && !note) return fail(res, 422, 'Ada barang rusak / kurang, isi catatannya');
      Object.assign(update, { qtyReceived, qtyDamaged });
      qty = qtyReceived;
    }

    await task.update(update);
    const extraNote = next === LAST_STEP ? `Diterima oleh: ${update.receivedBy}` : null;
    await logTracking(task.id, req.user, {
      event: 'step', step: next, label: stepLabel(next), qty,
      note: [extraNote, note, fefoNote].filter(Boolean).join(' · ') || null,
      photos: savePhotos(req.body.photos),
      ...(next === 4 ? readGps(req.body) : {}), // lokasi saat Check In
    });
    if (next === LAST_STEP) await applyStock(task, req.user); // inbound: stok gudang bertambah sebesar qty diterima baik

    const fresh = await LeadtimeDelivery.findByPk(task.id, { include: taskInclude, order: logOrder });
    res.json({ success: true, message: `${stepLabel(next)} tersimpan`, data: fresh });
  } catch (e) { fail(res, 500, e.message); }
});

router.post('/tasks/:id/issue', async (req, res) => {
  try {
    const task = await findMyTask(req.params.id, req.user.id);
    if (!task) return fail(res, 404, 'Pengiriman tidak ditemukan');
    if (!ACTIVE_STATUS.includes(task.status)) return fail(res, 400, `Pengiriman sudah ${task.status}`);
    const note = String(req.body.note || '').trim();
    if (!note) return fail(res, 422, 'Jelaskan kendalanya');
    if (note.length > 500) return fail(res, 422, 'Catatan maks 500 karakter');
    const photoError = checkPhotos(req.body.photos);
    if (photoError) return fail(res, 422, photoError);

    await task.update({ status: 'Delayed', notes: note });
    await logTracking(task.id, req.user, {
      event: 'issue', step: task.trackingStep, label: 'Issue Reported', note,
      photos: savePhotos(req.body.photos), ...readGps(req.body),
    });

    const fresh = await LeadtimeDelivery.findByPk(task.id, { include: taskInclude, order: logOrder });
    res.json({ success: true, message: 'Kendala terkirim ke admin', data: fresh });
  } catch (e) { fail(res, 500, e.message); }
});

module.exports = router;