/**
 * userService.js
 * Service untuk kelola user (lewat api.js: token otomatis, redirect ke login saat sesi habis).
 */
import api from "./api";
import { errorMessage } from "./errorMessage";

export const ambilSemuaUsers = async () => {
  try {
    const res = await api.get("/auth");
    return { success: true, data: res.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengambil users") }; }
};

export const tambahUser = async (userData) => {
  try {
    const res = await api.post("/auth/register", userData);
    return { success: true, message: res.data.message || "User berhasil ditambahkan" };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal menambahkan user") }; }
};

export const editUser = async (userId, userData) => {
  try {
    const res = await api.put(`/auth/${userId}`, userData);
    return { success: true, message: res.data.message || "User berhasil diupdate" };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengupdate user") }; }
};

export const hapusUser = async (userId) => {
  try {
    await api.delete(`/auth/${userId}`);
    return { success: true, message: "User berhasil dihapus" };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal menghapus user") }; }
};