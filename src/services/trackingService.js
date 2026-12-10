/**
 * trackingService.js
 * Order Tracking: master lokasi, Surat Jalan (admin/staff), dan API halaman driver.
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

// Trucks (Master Table): truk + kapasitas (karton). getVehicles juga mengembalikan SJ aktif yang memakai truk (busy)
export const getVehicles   = () => call(async () => (await api.get("/vehicle")).data);
export const tambahVehicle = (d) => call(async () => (await api.post("/vehicle", d)).data);
export const editVehicle   = (id, d) => call(async () => (await api.put(`/vehicle/${id}`, d)).data);
export const hapusVehicle  = (id) => call(async () => (await api.delete(`/vehicle/${id}`)).data);

// ── SURAT JALAN: ADMIN / STAFF ─────────────────────────────────────────────
export const getDrivers        = () => call(async () => (await api.get("/tracking/drivers")).data);
export const getTrackingDetail = (id) => call(async () => (await api.get(`/tracking/${id}`)).data);
export const getShipments      = (params) => call(async () => (await api.get("/tracking", { params })).data);
export const createShipment    = (d) => call(async () => (await api.post("/tracking", d)).data);        // SJ Sell Out
export const assignDriver      = (id, d) => call(async () => (await api.put(`/tracking/${id}/assign`, d)).data); // { driverId, vehiclePlate }
export const cancelShipment    = (id, note) => call(async () => (await api.post(`/tracking/${id}/cancel`, { note })).data);
export const getStockInfo      = (productId) => call(async () => (await api.get(`/tracking/stock/${productId}`)).data);
export const decideFM          = (id, approve, note) => call(async () => (await api.post(`/tracking/${id}/fm`, { approve, note })).data); // force majeure
export const getLiveMap        = () => call(async () => (await api.get("/tracking/live")).data);              // Live Map: posisi truk aktif
export const getDriverKpi      = (params) => call(async () => (await api.get("/tracking/kpi/drivers", { params })).data);     // { from, to }

// ── SURAT JALAN: DRIVER ─────────────────────────────────────────────────────
export const getMySJ      = (scope = "active", limit) => call(async () => (await api.get("/driver/sj", { params: { scope, limit } })).data); // history: + total
export const advanceStep  = (id, body) => call(async () => (await api.post(`/driver/sj/${id}/step`, body)).data);
export const reportIssue  = (id, body) => call(async () => (await api.post(`/driver/sj/${id}/issue`, body)).data); // { note, photos, latitude, longitude }
export const explainDelay = (id, body) => call(async () => (await api.post(`/driver/sj/${id}/late`, body)).data);  // { note, photos } — wajib kalau lewat ETA
export const returnSJ     = (id, body) => call(async () => (await api.post(`/driver/sj/${id}/returned`, body)).data); // batal otomatis: barang sudah kembali
export const requestFM    = (id, body) => call(async () => (await api.post(`/driver/sj/${id}/fm`, body)).data);    // { note, photos }
export const sendPosition = (id, gps) => call(async () => (await api.post(`/driver/sj/${id}/position`, gps)).data); // tiap 10 menit selama On the Way
export const getMyKpi     = (days = 90) => call(async () => (await api.get("/driver/kpi", { params: { days } })).data);