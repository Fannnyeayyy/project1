/**
 * tracking.js
 * Tahapan SURAT JALAN (harus sama dengan backend/src/utils/tracking.util.js), Sell In / Sell Out, jenis lokasi,
 * dan helper hitungan SJ (total, % pemenuhan, telat).
 */
import { API_URL } from "./apiConfig";

export const STEPS = [
  { no: 1, label: "SJ Created",             short: "Created" },
  { no: 2, label: "Accepted by Driver",     short: "Accepted" },
  { no: 3, label: "Loaded",                 short: "Loaded" },
  { no: 4, label: "SJ Verified",            short: "Verified" },
  { no: 5, label: "On The Way",             short: "On the Way" },
  { no: 6, label: "Arrived (Check In)",     short: "Arrived" },
  { no: 7, label: "Unloading & Inspection", short: "Inspected" },
  { no: 8, label: "Completed",              short: "Done" },
];
export const LAST_STEP = STEPS.length;
export const stepLabel = (no) => STEPS.find((s) => s.no === Number(no))?.label || `Step ${no}`;

// Teks tombol driver untuk tahap berikutnya
export const NEXT_ACTION = {
  2: "Accept this SJ",
  3: "Load Goods",
  4: "Verify SJ",
  5: "Start Trip",
  6: "Check In",
  7: "Unload & Inspect",
};

// inbound = Sell In (pabrik → gudang, stok +) · outbound = Sell Out (gudang → customer, stok − FEFO)
export const DIRECTIONS = [
  { key: "inbound",  label: "Sell In",  arrow: "↓", color: "#7c3aed", bg: "#ede9fe", origin: "factory",   destination: "warehouse", hint: "Factory → Warehouse" },
  { key: "outbound", label: "Sell Out", arrow: "↑", color: "#0891b2", bg: "#cffafe", origin: "warehouse", destination: "customer",  hint: "Warehouse → Customer" },
];
export const DIRECTION = Object.fromEntries(DIRECTIONS.map((d) => [d.key, d]));
export const TRACKING_STATUS = ["On Process", "Delayed", "Delivered", "Delivered - Short", "Cancelled"];
export const isActiveSJ = (n) => n?.status === "On Process" || n?.status === "Delayed";

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Tujuan yang sedang dituju (belum selesai)
export const currentStop = (n) => (n?.stops || []).find((s) => s.status !== "done") || null;
// Telat = SJ masih jalan & ETA tujuan yang belum selesai sudah lewat
export const isLateSJ = (n) => isActiveSJ(n) && (n.stops || []).some((s) => s.status !== "done" && s.eta < todayIso());
// ETA pernah diubah driver
export const etaChanged = (s) => s && s.etaOriginal && s.eta !== s.etaOriginal;

// Total qty SJ + % pemenuhan (diterima baik ÷ qty SJ)
export const sjTotals = (n) => {
  const items = n?.items || [];
  const sum = (k) => items.reduce((a, x) => a + (x[k] || 0), 0);
  const ordered = sum("qtyOrder");
  const received = sum("qtyReceived");
  const done = items.length > 0 && items.every((x) => x.qtyReceived != null);
  return {
    skus: items.length, ordered, loaded: sum("qtyLoaded"), received, short: sum("qtyShort"), damaged: sum("qtyDamaged"),
    pct: done && ordered ? (received / ordered) * 100 : null,
  };
};
export const fmtPct = (v) => (v == null ? "—" : `${v.toFixed(v >= 99.95 || v === 0 ? 0 : 1)}%`);
export const fmtRp = (v) => `Rp${Math.round(v || 0).toLocaleString("id-ID")}`;
export const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const fmtDayShort = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");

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