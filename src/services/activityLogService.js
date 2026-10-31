/**
 * activityLogService.js
 * Ambil riwayat aktivitas (khusus admin).
 */
import api from "./api";
import { errorMessage } from "./errorMessage";

export const ambilActivityLog = async (params = {}) => {
  try {
    const res = await api.get("/activity-log", { params });
    return { success: true, data: res.data.data || [] };
  } catch (e) {
    return { success: false, message: errorMessage(e, "Gagal mengambil activity log") };
  }
};
