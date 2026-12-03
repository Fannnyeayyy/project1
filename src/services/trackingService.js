/**
 * trackingService.js
 * Order Tracking: master lokasi, daftar driver, detail tracking, dan API halaman driver.
 */
import api from "./api";

const call = async (fn) => {
  try { return await fn(); }
  catch (e) {
    const d = e.response?.data;
    const firstError = d?.errors ? Object.values(d.errors)[0] : null;
    return { success: false, message: firstError || d?.message || e.message, errors: d?.errors };
  }
};

// ── LOKASI (Pabrik / Gudang / Customer) ─────────────────────────────────────
export const getLocations   = (type) => call(async () => (await api.get("/location", { params: type ? { type } : {} })).data);
export const tambahLocation = (d) => call(async () => (await api.post("/location", d)).data);
export const editLocation   = (id, d) => call(async () => (await api.put(`/location/${id}`, d)).data);
export const hapusLocation  = (id) => call(async () => (await api.delete(`/location/${id}`)).data);

// ── ADMIN / STAFF ───────────────────────────────────────────────────────────
export const getDrivers       = () => call(async () => (await api.get("/tracking/drivers")).data);
export const getTrackingDetail = (id) => call(async () => (await api.get(`/tracking/${id}`)).data);
export const getShipments     = (params) => call(async () => (await api.get("/tracking", { params })).data);
export const createShipment   = (d) => call(async () => (await api.post("/tracking", d)).data);
export const cancelShipment   = (id, note) => call(async () => (await api.post(`/tracking/${id}/cancel`, { note })).data);
export const getStockInfo     = (productId) => call(async () => (await api.get(`/tracking/stock/${productId}`)).data);

// ── DRIVER ──────────────────────────────────────────────────────────────────
export const getMyTasks   = (scope = "active") => call(async () => (await api.get("/driver/tasks", { params: { scope } })).data);
export const advanceStep  = (id, body) => call(async () => (await api.post(`/driver/tasks/${id}/step`, body)).data);
export const reportIssue  = (id, body) => call(async () => (await api.post(`/driver/tasks/${id}/issue`, body)).data); // { note, photos, latitude, longitude }