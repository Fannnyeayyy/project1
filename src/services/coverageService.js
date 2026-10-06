import api from "./api";


// ── STORE
export const getStores = async (type) => {
  try { const r = await api.get(`/coverage/store`, { params: { type } }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const tambahStore = async (data) => {
  try { const r = await api.post(`/coverage/store`, data); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const editStore = async (id, data) => {
  try { const r = await api.put(`/coverage/store/${id}`, data); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const hapusStore = async (id) => {
  try { const r = await api.delete(`/coverage/store/${id}`); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};

// ── COVERAGE PRODUCT
export const getCoverageProducts = async (type) => {
  try { const r = await api.get(`/coverage/product`, { params: { type } }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const tambahCoverageProduct = async (data) => {
  try { const r = await api.post(`/coverage/product`, data); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const hapusCoverageProduct = async (id) => {
  try { const r = await api.delete(`/coverage/product/${id}`); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};

// ── STATUS
export const getCoverageStatus = async (type) => {
  try { const r = await api.get(`/coverage/status/${type}`); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const updateStatus = async (data) => {
  try { const r = await api.put(`/coverage/status`, data); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};