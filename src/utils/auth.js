/**
 * auth.js
 * Helper sesi login: cek apakah token masih berlaku, dan hapus sesi kalau sudah habis.
 */

// Baca waktu kedaluwarsa (exp) dari payload JWT. Token tidak valid dianggap kedaluwarsa.
export const isTokenExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return !payload.exp || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

export const clearSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

// true kalau ada token dan belum kedaluwarsa. Token yang sudah habis langsung dihapus.
export const hasValidSession = () => {
  const token = localStorage.getItem("token");
  if (!token) return false;
  if (isTokenExpired(token)) {
    clearSession();
    return false;
  }
  return true;
};
