// API Configuration
// Alamat backend diambil dari file .env (VITE_API_URL).
// Kalau .env tidak ada, otomatis pakai http://localhost:3000/api.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export const API_BASE_URL = `${API_URL}/auth`;

export const API_ENDPOINTS = {
  // Auth
  LOGIN: `${API_BASE_URL}/login`,

  // Users
  USERS: `${API_BASE_URL}/`,
  USER_BY_ID: (id) => `${API_BASE_URL}/${id}`,

  // Dashboard (untuk future development)
  DASHBOARD_STATS: `${API_BASE_URL}/dashboard/stats`,
  DASHBOARD_FORECAST: `${API_BASE_URL}/dashboard/forecast`,
};

export default API_BASE_URL;