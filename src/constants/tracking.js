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
// Returning = dibatalkan otomatis (lewat 10 hari), truk sedang membawa barang balik — driver & truk masih tertahan
export const TRACKING_STATUS = ["On Process", "Delayed", "Returning", "Delivered", "Delivered - Short", "Cancelled"];
export const isActiveSJ = (n) => n?.status === "On Process" || n?.status === "Delayed" || n?.status === "Returning";
export const isRunningSJ = (n) => n?.status === "On Process" || n?.status === "Delayed"; // masih menuju tujuan
// Truk sedang bergerak (On the Way / Returning) → HP driver mengirim lokasi tiap POSITION_EVERY_MIN menit (Live Map)
export const isMovingSJ = (n) => n?.status === "Returning" || (isRunningSJ(n) && n.trackingStep === 5);
export const POSITION_EVERY_MIN = 10;
export const STALE_AFTER_MIN = 25; // lebih lama dari ini tanpa kiriman → "lokasi terakhir … lalu"

// Aturan waktu (sama dengan backend utils/tracking.util.js, hari kalender, Minggu dihitung):
// pesanan hanya untuk hari ini · ETA = berangkat + 3 hari · lewat ETA → Delayed & driver wajib alasan
// · hari ke-10 dari berangkat & belum check in → batal otomatis
export const ETA_DAYS = 3;
export const CANCEL_AFTER_DAYS = 10;

export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Tujuan yang sedang dituju (belum selesai)
export const currentStop = (n) => (n?.stops || []).find((s) => s.status === "pending" || s.status === "arrived") || null;
// Telat = SJ masih jalan & tujuan yang belum didatangi sudah lewat ETA
export const isLateSJ = (n) => isRunningSJ(n) && (n.stops || []).some((s) => s.status === "pending" && s.eta < todayIso());
// (data lama) ETA pernah diubah driver
export const etaChanged = (s) => s && s.etaOriginal && s.eta !== s.etaOriginal;
export const etaWarning = (n) => isLateSJ(n);
// Tanggal SJ dibatalkan otomatis kalau belum check in
export const cutoffOf = (n) => (n?.departDate ? addDaysIso(n.departDate, CANCEL_AFTER_DAYS) : null);
// Tujuan saat ini sudah lewat ETA & belum check in
export const lateStopOf = (n) => {
  const s = currentStop(n);
  return isRunningSJ(n) && s && s.status === "pending" && s.eta < todayIso() ? s : null;
};
// Driver wajib isi alasan telat di tujuan ini sebelum bisa lanjut
export const needsDelayReason = (n) => {
  const s = lateStopOf(n);
  return !!s && n.trackingStep >= 2 && !(n.logs || []).some((l) => l.event === "lateReason" && l.stopId === s.id);
};
export const addDaysIso = (iso, days) => {
  const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
// Jenis truk — kapasitas default (karton), sama dengan backend utils/tracking.util.js.
// Perkiraan: 1 karton ±0,02 m³, ±85% ruang bak terpakai. Bisa diubah per truk di Master Table → Trucks.
export const VEHICLE_TYPES = {
  "Wingbox":   { capacity: 1900, use: "Sell In",  size: "±45 m³ · 16 ton", color: "#7c3aed", bg: "#ede9fe" },
  "Fuso":      { capacity: 850,  use: "Sell In",  size: "±20 m³ · 7 ton",  color: "#2563eb", bg: "#dbeafe" },
  "CDD":       { capacity: 450,  use: "Sell Out", size: "±10 m³ · 4 ton",  color: "#0891b2", bg: "#cffafe" },
  "CDE":       { capacity: 250,  use: "Sell Out", size: "±6 m³ · 2 ton",   color: "#059669", bg: "#d1fae5" },
  "Blind Van": { capacity: 125,  use: "Sell Out", size: "±3 m³ · 0,8 ton", color: "#d97706", bg: "#fef3c7" },
};
export const vehicleLabel = (v) => (v ? `${v.type} ${v.plate}` : "");
// Keterisian truk: muatan ÷ kapasitas
export const fillColor = (pct) => (pct > 100 ? "#ef4444" : pct >= 90 ? "#f59e0b" : "#3b82f6");

// Force majeure: driver mengajukan, admin memutuskan. Disetujui = keterlambatan tidak dihitung di KPI driver
export const FM_STATUS = {
  requested: { label: "Force majeure requested", short: "FM PENDING", color: "#b45309", bg: "#fef3c7" },
  approved:  { label: "Force majeure approved",  short: "FORCE MAJEURE", color: "#6d28d9", bg: "#ede9fe" },
  rejected:  { label: "Force majeure rejected",  short: "FM REJECTED", color: "#475569", bg: "#f1f5f9" },
};
export const lastLog = (n, event) => [...(n?.logs || [])].reverse().find((l) => l.event === event);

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
// Untuk KPI: dibulatkan ke bawah, jadi 99,99% tampil 99.9% (bukan 100%) kalau masih ada yang kurang
export const fmtPctFloor = (v) => (v == null ? "—" : v >= 100 ? "100%" : `${(Math.floor(v * 10) / 10).toFixed(1)}%`);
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