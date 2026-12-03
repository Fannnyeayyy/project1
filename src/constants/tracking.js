/**
 * tracking.js
 * Tahapan Order Tracking (harus sama dengan backend/src/utils/tracking.util.js) + jenis lokasi.
 */
import { API_URL } from "./apiConfig";

export const STEPS = [
  { no: 1, label: "Order Created",          short: "Created",    by: "Admin" },
  { no: 2, label: "Loaded & Verified",      short: "Loaded",     by: "Driver" },
  { no: 3, label: "On the Way",             short: "On the Way", by: "Driver" },
  { no: 4, label: "Arrived (Check In)",     short: "Arrived",    by: "Driver" },
  { no: 5, label: "Unloading & Inspection", short: "Inspected",  by: "Driver" },
  { no: 6, label: "Completed (Check Out)",  short: "Completed",  by: "Driver" },
];
export const LAST_STEP = STEPS.length;
export const stepLabel = (no) => STEPS.find((s) => s.no === Number(no))?.label || `Step ${no}`;

// Teks tombol driver untuk maju ke tahap berikutnya
export const NEXT_ACTION = {
  2: "Load & Verify Goods",
  3: "Start Trip",
  4: "Check In at Destination",
  5: "Unload & Inspect",
  6: "Check Out & Finish",
};

// Arah pengiriman: inbound = pabrik → gudang (stok +), outbound = gudang → customer (stok − FEFO)
export const DIRECTIONS = [
  { key: "inbound",  label: "Inbound",  arrow: "↓", color: "#7c3aed", bg: "#ede9fe", origin: "factory",   destination: "warehouse", hint: "Factory → Warehouse" },
  { key: "outbound", label: "Outbound", arrow: "↑", color: "#0891b2", bg: "#cffafe", origin: "warehouse", destination: "customer",  hint: "Warehouse → Customer" },
];
export const DIRECTION = Object.fromEntries(DIRECTIONS.map((d) => [d.key, d]));
export const TRACKING_STATUS = ["On Process", "Delayed", "Delivered", "Cancelled"];

export const LOCATION_TYPES = [
  { key: "factory",   label: "Factory",   color: "#7c3aed", bg: "#ede9fe" },
  { key: "warehouse", label: "Warehouse", color: "#2563eb", bg: "#dbeafe" },
  { key: "customer",  label: "Customer",  color: "#059669", bg: "#d1fae5" },
];
export const LOCATION_TYPE = Object.fromEntries(LOCATION_TYPES.map((t) => [t.key, t]));

// Alamat file foto di backend: API_URL "http://localhost:3000/api" → "http://localhost:3000/uploads/tracking/x.jpg"
const FILE_BASE = API_URL.replace(/\/api\/?$/, "");
export const photoUrl = (path) => `${FILE_BASE}/uploads/${path}`;
export const parsePhotos = (log) => { try { return JSON.parse(log?.photos || "[]"); } catch { return []; } };
// Semua foto dari riwayat pengiriman → [{ src, label, time, by, issue }] (dipakai galeri & lightbox)
export const collectPhotos = (logs = []) =>
  logs.flatMap((l) => parsePhotos(l).map((p) => ({
    src: photoUrl(p), label: l.label, time: l.createdAt, by: l.username, issue: l.event === "issue",
  })));
export const mapsPoint = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

// "Jl. ... , Klaten"
export const fullAddress = (loc) => (loc ? [loc.address, loc.city].filter(Boolean).join(", ") : "—");

// "3 Dec, 14:05"
export const fmtDateTime = (v) =>
  v
    ? new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "—";