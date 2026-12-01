/**
 * roles.js
 * Role pengguna & hak aksesnya.
 *   admin  → akses semua menu, boleh tambah / edit / hapus
 *   staff  → hanya baca: Dashboard & Detail (tanpa tombol Add / Edit / Delete)
 *   driver → tampilan khusus driver (/driver)
 */
export const ROLES = [
  { key: "admin",  label: "Admin",  title: "Administrator", badge: { background: "#dbeafe", color: "#2563eb" }, avatar: "linear-gradient(135deg, #2563eb, #60a5fa)" },
  { key: "staff",  label: "Staff",  title: "Staff",         badge: { background: "#d1fae5", color: "#059669" }, avatar: "linear-gradient(135deg, #10b981, #6ee7b7)" },
  { key: "driver", label: "Driver", title: "Driver",        badge: { background: "#fef3c7", color: "#b45309" }, avatar: "linear-gradient(135deg, #f59e0b, #fcd34d)" },
];

const BY_KEY = Object.fromEntries(ROLES.map((r) => [r.key, r]));

// Role lama 'user' diperlakukan sebagai staff
export const normalizeRole = (role) => {
  const r = String(role || "").toLowerCase();
  return r === "user" ? "staff" : r;
};

export const roleInfo = (role) => BY_KEY[normalizeRole(role)] || BY_KEY.staff;

// Role user yang sedang login (dari localStorage)
export const currentRole = () => {
  try {
    return normalizeRole(JSON.parse(localStorage.getItem("user") || "{}").role);
  } catch {
    return "";
  }
};

// Halaman awal tiap role setelah login
export const homePathFor = (role) => (normalizeRole(role) === "driver" ? "/driver" : "/dashboard");
