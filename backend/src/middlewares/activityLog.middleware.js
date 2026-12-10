/**
 * activityLog.middleware.js
 * Mencatat otomatis setiap aksi Tambah / Edit / Hapus yang BERHASIL ke tabel activity_logs.
 * Dipasang sekali di app.js, sehingga controller tidak perlu diubah.
 */
const { Op } = require('sequelize');
const ActivityLog = require('../models/activityLog.model');
const User = require('../models/user.model');
const { Brand, SubBrand, Product } = require('../models/master-table.model');
const {
  LeadtimeDelivery, ServiceLevelPerformance, StockDistributor, Forecast,
} = require('../models/detail.model');
const { Location } = require('../models/tracking.model');
const { stepLabel } = require('../utils/tracking.util');
const { DeliveryNote } = require('../models/deliveryNote.model');
const { Vehicle } = require('../models/vehicle.model');

const ACTIONS = { POST: 'Tambah', PUT: 'Edit', DELETE: 'Hapus' };
const ACCOUNT_LABEL = { indomaret: 'Indomaret', alfamart: 'Alfamart', mt: 'Modern Trade', gt: 'General Trade' };

const productName = async (productId) => (productId ? (await Product.findByPk(productId))?.name : null);

// Label data detail: "Nama Produk (Indomaret)"
const detailLabel = async (data) => {
  const name = (await productName(data.productId)) || `Produk #${data.productId ?? '-'}`;
  const acc = ACCOUNT_LABEL[data.account];
  return acc ? `${name} (${acc})` : name;
};

// Daftar modul: pola URL → nama modul, model (untuk membaca data sebelum diubah/dihapus), dan cara membuat keterangan
const MODULES = [
  { pattern: /^\/api\/master-table\/product\/(\d+)\/prices$/, name: 'Harga Produk', model: Product,
    label: async (d) => (d.prices ? `${d.name}: ${d.prices.map((p) => p.year).join(', ') || 'semua harga tahunan dihapus'}` : null) },
  { pattern: /^\/api\/master-table\/product(?:\/(\d+))?$/,   name: 'Product',   model: Product,  label: async (d) => d.name },
  { pattern: /^\/api\/master-table\/sub-brand(?:\/(\d+))?$/, name: 'Sub Brand', model: SubBrand, label: async (d) => d.name },
  { pattern: /^\/api\/master-table(?:\/(\d+))?\/?$/,         name: 'Brand',     model: Brand,    label: async (d) => d.name },
  { pattern: /^\/api\/detail\/leadtime(?:\/(\d+))?$/,          name: 'Leadtime Delivery',     model: LeadtimeDelivery,        label: detailLabel },
  { pattern: /^\/api\/detail\/service-level(?:\/(\d+))?$/,     name: 'Service Level',         model: ServiceLevelPerformance, label: detailLabel },
  { pattern: /^\/api\/detail\/stock-distributor(?:\/(\d+))?$/, name: 'Stock Distributor',     model: StockDistributor,        label: detailLabel },
  { pattern: /^\/api\/detail\/forecast(?:\/(\d+))?$/,          name: 'Forecast',              model: Forecast,                label: detailLabel },
  { pattern: /^\/api\/location(?:\/(\d+))?$/, name: 'Location', model: Location, label: async (d) => d.name },
  { pattern: /^\/api\/vehicle(?:\/(\d+))?$/, name: 'Trucks', model: Vehicle, label: async (d) => `${d.plate} (${d.type})` },
  // Surat Jalan (Order Tracking)
  { pattern: /^\/api\/tracking$/, name: 'Order Tracking',
    label: async (d) => `Sell Out SJ · ${(d.stops || []).reduce((a, s) => a + (s.items || []).length, 0)} SKU · ${(d.stops || []).length} tujuan` },
  { pattern: /^\/api\/tracking\/(\d+)\/assign$/, name: 'Order Tracking', model: DeliveryNote, action: 'Edit', label: async (d) => `${d.sjNo} — Driver Assigned` },
  { pattern: /^\/api\/tracking\/(\d+)\/cancel$/, name: 'Order Tracking', model: DeliveryNote, action: 'Edit', label: async (d) => `${d.sjNo} — Cancelled` },
  { pattern: /^\/api\/tracking\/(\d+)\/fm$/, name: 'Order Tracking', model: DeliveryNote, action: 'Edit',
    label: async (d) => `${d.sjNo} — Force Majeure ${d.approve === true || d.approve === 'true' ? 'Approved' : 'Rejected'}` },
  { pattern: /^\/api\/driver\/sj\/(\d+)\/(?:late|fm|returned)$/, name: 'Order Tracking', model: DeliveryNote, action: 'Edit',
    label: async (d, req) => `${d.sjNo} — ${req.path.endsWith('/late') ? 'Delay Explained' : req.path.endsWith('/returned') ? 'Returned' : 'Force Majeure Requested'}` },
  { pattern: /^\/api\/driver\/sj\/(\d+)\/(?:step|issue)$/, name: 'Order Tracking', model: DeliveryNote, action: 'Edit',
    label: async (d, req) => `${d.sjNo} — ${req.path.endsWith('/issue') ? 'Issue Reported' : stepLabel((d.trackingStep || 0) + 1)}` },
  { pattern: /^\/api\/auth\/register$/, name: 'User', label: async (d) => `${d.username} (${d.role || 'user'})` },
  { pattern: /^\/api\/auth\/(\d+)$/,    name: 'User', model: User, label: async (d) => d.username },
];

const activityLogger = async (req, res, next) => {
  if (!ACTIONS[req.method]) return next();

  const path = req.originalUrl.split('?')[0];
  const mod = MODULES.find((m) => m.pattern.test(path));
  if (!mod) return next();
  const action = mod.action || ACTIONS[req.method];

  // Untuk edit/hapus: simpan data lama dulu (setelah dihapus datanya sudah tidak bisa dibaca)
  const id = path.match(mod.pattern)[1];
  let before = null;
  if (id && mod.model) {
    try { before = (await mod.model.findByPk(id))?.toJSON() || null; } catch { before = null; }
  }

  res.on('finish', async () => {
    if (res.statusCode >= 400 || !req.user) return; // hanya aksi yang berhasil & oleh user login
    try {
      const data = req.method === 'DELETE' ? before || {} : { ...(before || {}), ...req.body };
      let description = (await mod.label(data, { path })) || (id ? `ID ${id}` : null);
      // Edit: tampilkan perubahan nama, misalnya "Labello → Labello Lip"
      if (req.method === 'PUT' && before) {
        const oldLabel = await mod.label(before, { path });
        if (oldLabel && description && oldLabel !== description) description = `${oldLabel} → ${description}`;
      }
      await ActivityLog.create({
        userId: req.user.id,
        username: req.user.username,
        action,
        module: mod.name,
        description,
        ipAddress: req.ip,
      });
    } catch (e) {
      console.error('[ActivityLog] gagal mencatat:', e.message);
    }
  });

  next();
};

// ---------- Pencatat login ----------
const FAILED_WINDOW_MS = 15 * 60 * 1000; // percobaan gagal dalam 15 menit digabung jadi 1 baris
const MAX_USERNAME = 30;

// Username tidak terdaftar disamarkan, karena kadang yang terketik di kolom username justru password
const mask = (text) => {
  if (text.length <= 2) return '*'.repeat(text.length);
  if (text.length <= 4) return `${text[0]}${'*'.repeat(text.length - 1)}`;
  return `${text.slice(0, 2)}***${text.slice(-2)}`;
};

// Dipanggil dari auth.controller untuk login berhasil / gagal
const logLogin = async ({ userId = null, username, success, ip }) => {
  try {
    if (success) {
      await ActivityLog.create({ userId, username: username || '-', action: 'Login', module: 'Login', description: null, ipAddress: ip });
      return;
    }

    // A. bedakan penyebab, C. potong yang terlalu panjang, B. samarkan yang tidak terdaftar
    const typed = String(username || '').trim().slice(0, MAX_USERNAME);
    const user = typed ? await User.findOne({ where: { username: typed } }) : null;
    const shownName = user ? typed : typed ? mask(typed) : '(kosong)';
    const reason = user ? 'Password salah' : 'Username tidak terdaftar';

    // Sudah ada catatan gagal yang sama dalam 15 menit terakhir? → tambah hitungan saja
    const recent = await ActivityLog.findOne({
      where: {
        action: 'Login Gagal', username: shownName, ipAddress: ip,
        createdAt: { [Op.gte]: new Date(Date.now() - FAILED_WINDOW_MS) },
      },
      order: [['createdAt', 'DESC']],
    });
    if (recent) {
      const count = (Number((recent.description || '').match(/(\d+)x percobaan/)?.[1]) || 1) + 1;
      await recent.update({ description: `${reason} · ${count}x percobaan` });
      return;
    }
    await ActivityLog.create({
      userId: user ? user.id : null, username: shownName, action: 'Login Gagal', module: 'Login',
      description: reason, ipAddress: ip,
    });
  } catch (e) {
    console.error('[ActivityLog] gagal mencatat login:', e.message);
  }
};

module.exports = { activityLogger, logLogin };