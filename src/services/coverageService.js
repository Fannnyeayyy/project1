import axios from "axios";

const BASE = "http://localhost:3000/api/coverage";
const h = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

// ── STORE
export const getStores = async (type) => {
  try { const r = await axios.get(`${BASE}/store`, { headers: h(), params: { type } }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const tambahStore = async (data) => {
  try { const r = await axios.post(`${BASE}/store`, data, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const editStore = async (id, data) => {
  try { const r = await axios.put(`${BASE}/store/${id}`, data, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const hapusStore = async (id) => {
  try { const r = await axios.delete(`${BASE}/store/${id}`, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};

// ── COVERAGE PRODUCT
export const getCoverageProducts = async (type) => {
  try { const r = await axios.get(`${BASE}/product`, { headers: h(), params: { type } }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const tambahCoverageProduct = async (data) => {
  try { const r = await axios.post(`${BASE}/product`, data, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const hapusCoverageProduct = async (id) => {
  try { const r = await axios.delete(`${BASE}/product/${id}`, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};

// ── STATUS
export const getCoverageStatus = async (type) => {
  try { const r = await axios.get(`${BASE}/status/${type}`, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};
export const updateStatus = async (data) => {
  try { const r = await axios.put(`${BASE}/status`, data, { headers: h() }); return r.data; }
  catch (e) { return { success: false, message: e.response?.data?.message || e.message }; }
};