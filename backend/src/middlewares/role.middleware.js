/**
 * role.middleware.js
 * Batasi akses route berdasarkan role user (dipasang SETELAH auth.middleware).
 *
 * Role:
 *   admin  → akses semua, boleh tambah / edit / hapus
 *   staff  → hanya baca (Dashboard & Detail), tidak bisa mengubah data
 *   driver → tampilan khusus driver, tidak bisa membuka data Dashboard / Detail / Master Table
 *
 * Contoh: router.get('/x', auth, allowRoles('admin', 'staff'), handler)
 */
const ROLES = ['admin', 'staff', 'driver'];

// Role lama 'user' (sebelum ada staff & driver) diperlakukan sebagai staff
const normalizeRole = (role) => {
  const r = String(role || '').toLowerCase();
  return r === 'user' ? 'staff' : r;
};

const allowRoles = (...allowed) => (req, res, next) => {
  if (!allowed.includes(normalizeRole(req.user?.role))) {
    return res.status(403).json({ message: 'Akses ditolak untuk role ini' });
  }
  next();
};

module.exports = { ROLES, normalizeRole, allowRoles };
