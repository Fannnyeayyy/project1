/**
 * productService.js
 * Service untuk CRUD product (lewat api.js: token otomatis, redirect ke login saat sesi habis).
 */
import api from "./api";
import { errorMessage } from "./errorMessage";

export const ambilSemuaProducts = async () => {
  try {
    const res = await api.get("/master-table/product/list");
    return { success: true, data: res.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengambil products") }; }
};

export const ambilProductById = async (id) => {
  try {
    const res = await api.get(`/master-table/product/${id}`);
    return { success: true, data: res.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengambil product") }; }
};

export const tambahProduct = async (name, subBrandId, hargaPerCarton = 0, qtyPerCarton = 1) => {
  try {
    const res = await api.post("/master-table/product", { name, subBrandId, hargaPerCarton, qtyPerCarton });
    return { success: true, message: res.data.message || "Product berhasil ditambahkan", data: res.data.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal menambahkan product") }; }
};

export const editProduct = async (id, name, subBrandId, hargaPerCarton = 0, qtyPerCarton = 1) => {
  try {
    const res = await api.put(`/master-table/product/${id}`, { name, subBrandId, hargaPerCarton, qtyPerCarton });
    return { success: true, message: res.data.message || "Product berhasil diupdate", data: res.data.data };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal mengupdate product") }; }
};

export const hapusProduct = async (id) => {
  try {
    await api.delete(`/master-table/product/${id}`);
    return { success: true, message: "Product berhasil dihapus" };
  } catch (e) { return { success: false, message: errorMessage(e, "Gagal menghapus product") }; }
};