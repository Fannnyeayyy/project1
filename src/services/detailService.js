/**
 * detailService.js
 * Service untuk semua tabel detail + forecast.
 */
import api from "./api";


const call = async (fn) => { try { return await fn(); } catch (e) { return { success: false, message: e.response?.data?.message || e.message }; } };

// ── LEADTIME ──────────────────────────────────────────────────────────────────
export const getLeadtime          = (p) => call(async () => { const r = await api.get(`/detail/leadtime`, { params: p }); return r.data; });
export const tambahLeadtime       = (d) => call(async () => { const r = await api.post(`/detail/leadtime`, d); return r.data; });
export const editLeadtime         = (id, d) => call(async () => { const r = await api.put(`/detail/leadtime/${id}`, d); return r.data; });
export const hapusLeadtime        = (id) => call(async () => { const r = await api.delete(`/detail/leadtime/${id}`); return r.data; });

// ── STOCK INDOMARET ───────────────────────────────────────────────────────────
export const getStockIndomaret    = (p) => call(async () => { const r = await api.get(`/detail/stock-indomaret`, { params: p }); return r.data; });
export const tambahStockIndomaret = (d) => call(async () => { const r = await api.post(`/detail/stock-indomaret`, d); return r.data; });
export const editStockIndomaret   = (id, d) => call(async () => { const r = await api.put(`/detail/stock-indomaret/${id}`, d); return r.data; });
export const hapusStockIndomaret  = (id) => call(async () => { const r = await api.delete(`/detail/stock-indomaret/${id}`); return r.data; });

// ── SERVICE LEVEL ─────────────────────────────────────────────────────────────
export const getServiceLevel      = (p) => call(async () => { const r = await api.get(`/detail/service-level`, { params: p }); return r.data; });
export const getSalesPerBrand     = ()  => call(async () => { const r = await api.get(`/detail/service-level/sales-per-brand`); return r.data; });
export const tambahServiceLevel   = (d) => call(async () => { const r = await api.post(`/detail/service-level`, d); return r.data; });
export const editServiceLevel     = (id, d) => call(async () => { const r = await api.put(`/detail/service-level/${id}`, d); return r.data; });
export const hapusServiceLevel    = (id) => call(async () => { const r = await api.delete(`/detail/service-level/${id}`); return r.data; });

// ── STOCK DISTRIBUTOR ─────────────────────────────────────────────────────────
export const getStockDistributor  = (p) => call(async () => { const r = await api.get(`/detail/stock-distributor`, { params: p }); return r.data; });
export const tambahStockDistributor = (d) => call(async () => { const r = await api.post(`/detail/stock-distributor`, d); return r.data; });
export const editStockDistributor = (id, d) => call(async () => { const r = await api.put(`/detail/stock-distributor/${id}`, d); return r.data; });
export const hapusStockDistributor = (id) => call(async () => { const r = await api.delete(`/detail/stock-distributor/${id}`); return r.data; });

// ── PRODUCT PERFORMANCE (dihitung otomatis dari Service Level, hanya baca) ──────
export const getProductPerformance = (p) => call(async () => { const r = await api.get(`/detail/product-performance`, { params: p }); return r.data; });

// ── FORECAST ──────────────────────────────────────────────────────────────────
export const getForecast          = (p) => call(async () => { const r = await api.get(`/detail/forecast`, { params: p }); return r.data; });
export const getLatestForecast    = ()  => call(async () => { const r = await api.get(`/detail/forecast/latest`); return r.data; });
export const tambahForecast       = (d) => call(async () => { const r = await api.post(`/detail/forecast`, d); return r.data; });
export const editForecast         = (id, d) => call(async () => { const r = await api.put(`/detail/forecast/${id}`, d); return r.data; });
export const hapusForecast        = (id) => call(async () => { const r = await api.delete(`/detail/forecast/${id}`); return r.data; });