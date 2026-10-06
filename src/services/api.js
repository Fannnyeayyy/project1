/**
 * api.js
 * Satu instance axios untuk semua request ke backend.
 * - baseURL diambil dari .env (lewat apiConfig), jadi cukup tulis path: api.get("/detail/leadtime")
 * - Token login otomatis ditempel di setiap request, tidak perlu headers manual lagi.
 */
import axios from "axios";
import { API_URL } from "../constants/apiConfig";

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
