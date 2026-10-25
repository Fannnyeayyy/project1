/**
 * api.js
 * Satu instance axios untuk semua request ke backend.
 * - baseURL diambil dari .env (lewat apiConfig), jadi cukup tulis path: api.get("/detail/leadtime")
 * - Token login otomatis ditempel di setiap request, tidak perlu headers manual lagi.
 * - Kalau backend membalas 401 (token habis/tidak valid), sesi dihapus dan user diarahkan ke halaman login.
 */
import axios from "axios";
import { API_URL } from "../constants/apiConfig";
import { clearSession } from "../utils/auth";

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let redirecting = false; // cegah redirect berkali-kali kalau beberapa request gagal bersamaan

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !redirecting && window.location.pathname !== "/login") {
      redirecting = true;
      clearSession();
      window.location.href = "/login?expired=1";
    }
    return Promise.reject(error);
  },
);

export default api;