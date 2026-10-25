/**
 * subBrandService.js
 * Service untuk CRUD sub brand (lewat api.js: token otomatis, redirect ke login saat sesi habis).
 */
import api from "./api";
import { errorMessage } from "./errorMessage";

export const ambilSemuaSubBrands = async () => {
  try {
    const res = await api.get("/master-table/sub-brand/list");
    return { success: true, data: res.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengambil sub brands") }; }
};

export const ambilSubBrandById = async (id) => {
  try {
    const res = await api.get(`/master-table/sub-brand/${id}`);
    return { success: true, data: res.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengambil sub brand") }; }
};

export const tambahSubBrand = async (name, brandId) => {
  try {
    const res = await api.post("/master-table/sub-brand", { name, brandId });
    return { success: true, message: res.data.message || "Sub Brand berhasil ditambahkan", data: res.data.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal menambahkan sub brand") }; }
};

export const editSubBrand = async (id, name, brandId) => {
  try {
    const res = await api.put(`/master-table/sub-brand/${id}`, { name, brandId });
    return { success: true, message: res.data.message || "Sub Brand berhasil diupdate", data: res.data.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengupdate sub brand") }; }
};

export const hapusSubBrand = async (id) => {
  try {
    await api.delete(`/master-table/sub-brand/${id}`);
    return { success: true, message: "Sub Brand berhasil dihapus" };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal menghapus sub brand") }; }
};