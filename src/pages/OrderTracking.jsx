/**
 * OrderTracking.jsx
 * Semua pengiriman yang punya driver: Inbound (pabrik → gudang) dan Outbound (gudang → customer).
 *   - Admin : buat pengiriman baru, lihat detail, batalkan
 *   - Staff : hanya lihat
 * Klik satu baris → panel detail dengan tahap, alamat, qty, batch FEFO, foto bukti, GPS, dan riwayat.
 * Data refresh otomatis tiap 30 detik supaya update dari driver langsung terlihat.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import { Plus, Search, RefreshCw, Truck, AlertTriangle, Clock, CheckCircle2, ChevronLeft, ChevronRight, ArrowRight, Download } from "lucide-react";
import { exportToExcel } from "../utils/exportExcel";
import { ACCOUNT_LABEL } from "../constants/accounts";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import Toast from "../components/Toast";
import StatusChip from "../components/detail/StatusChip";
import { DirectionTag } from "../components/tracking/TrackingTimeline";
import ShipmentDetail from "../components/tracking/ShipmentDetail";
import FormShipment from "../models/FormShipment";
import { getShipments, getDrivers, createShipment } from "../services/trackingService";
import { DIRECTIONS, DIRECTION, TRACKING_STATUS, LAST_STEP, STEPS, stepLabel } from "../constants/tracking";
import { currentRole } from "../constants/roles";

const PER_PAGE = 10;
const pad = (n) => String(n).padStart(2, "0");
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");
const isActive = (r) => r.status === "On Process" || r.status === "Delayed";
const isOverdue = (r) => isActive(r) && r.eta < todayIso();

// Kolom file Excel (mengikuti filter yang sedang aktif)
const EXPORT_COLUMNS = [
  { key: "id", label: "No" },
  { key: "shipmentNo", label: "Delivery Note", render: (v, r) => v || `Order #${r.id}` },
  { key: "direction", label: "Type", render: (v) => DIRECTION[v]?.label || v },
  { key: "product", label: "Product", render: (_, r) => r.product?.name || "—" },
  { key: "brand", label: "Brand", render: (_, r) => r.brand?.name || "—" },
  { key: "account", label: "Channel", render: (v) => ACCOUNT_LABEL[v] || v || "—" },
  { key: "qtyOrder", label: "Qty Ordered" },
  { key: "qtyLoaded", label: "Qty Loaded", render: (v) => v ?? "—" },
  { key: "qtyReceived", label: "Qty Received", render: (v) => v ?? "—" },
  { key: "qtyDamaged", label: "Qty Damaged", render: (v) => v ?? "—" },
  { key: "origin", label: "From", render: (_, r) => r.origin?.name || "—" },
  { key: "destination", label: "To", render: (_, r) => r.destination?.name || "—" },
  { key: "city", label: "Destination City", render: (_, r) => r.destination?.city || "—" },
  { key: "driver", label: "Driver", render: (_, r) => r.driver?.username || "—" },
  { key: "tanggalKeluarPabrik", label: "Created", render: (v) => v || "—" },
  { key: "eta", label: "ETA" },
  { key: "trackingStep", label: "Step", render: (v) => `${v}/${LAST_STEP} ${stepLabel(v)}` },
  { key: "status", label: "Status" },
  { key: "receivedBy", label: "Received By", render: (v) => v || "—" },
  { key: "notes", label: "Notes", render: (v) => v || "—" },
];

const th = "px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest whitespace-nowrap";

// Batang progres kecil di tabel
function MiniProgress({ step, status }) {
  const color = status === "Cancelled" ? "#94a3b8" : status === "Delayed" ? "#ef4444" : status === "Delivered" ? "#10b981" : "#2563eb";
  return (
    <div className="min-w-[120px]">
      <div className="flex gap-0.5">
        {STEPS.map((s) => (
          <div key={s.no} className="h-1.5 flex-1 rounded-full" style={{ background: s.no <= step ? color : "#e2e8f0" }} />
        ))}
      </div>
      <span className="text-[11px]" style={{ color: "#64748b" }}>{step}/{LAST_STEP} · {STEPS[step - 1]?.short}</span>
    </div>
  );
}

function SummaryCard({ icon, label, value, color, bg, active, onClick }) {
  const Icon = icon;
  return (
    <button onClick={onClick} className="bg-white rounded-xl p-4 text-left flex items-center gap-3 transition-all"
      style={{ border: `1px solid ${active ? color : "#e2e8f0"}`, boxShadow: active ? `0 0 0 1px ${color}` : "none" }}>
      <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: bg }}>
        <Icon size={18} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold leading-none" style={{ color: "#1e293b" }}>{value}</p>
        <p className="text-xs mt-1" style={{ color: "#64748b" }}>{label}</p>
      </div>
    </button>
  );
}

export default function OrderTracking() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const isAdmin = currentRole() === "admin";
  const [rows, setRows] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState("");
  const [quick, setQuick] = useState(""); // filter kartu: active | delayed | overdue | delivered
  const [driverId, setDriverId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPageRaw] = useState(1);
  const scrollRef = useRef(null);
  // Ganti halaman → isi tabel kembali ke paling atas
  const setPage = (n) => { setPageRaw(n); scrollRef.current?.scrollTo({ top: 0 }); };
  const location = useLocation();
  // Dibuka dari Dashboard / tab Leadtime → panel detail pengiriman itu langsung terbuka
  const [detailId, setDetailId] = useState(location.state?.openId || null);
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0); // naik tiap refresh → panel detail ikut memuat ulang
  const [lastUpdate, setLastUpdate] = useState(null);

  // silent = refresh otomatis (tanpa ikon loading & tanpa pesan error)
  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await getShipments();
    if (res.success) { setRows(res.data); setLastUpdate(new Date()); setRefreshKey((k) => k + 1); }
    else if (!silent) setToast({ message: res.message, type: "error" });
    if (!silent) setLoading(false);
  };
  useEffect(() => {
    load();
    getDrivers().then((r) => r.success && setDrivers(r.data));
    // Update dari driver muncul sendiri: refresh tiap 30 detik (hanya saat tab browser sedang dibuka)
    const timer = setInterval(() => { if (!document.hidden) load(true); }, 30000);
    return () => clearInterval(timer);
  }, []);

  const counts = useMemo(() => ({
    active: rows.filter((r) => r.status === "On Process").length,
    delayed: rows.filter((r) => r.status === "Delayed").length,
    overdue: rows.filter(isOverdue).length,
    delivered: rows.filter((r) => r.status === "Delivered").length,
  }), [rows]);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) =>
      (!direction || r.direction === direction) &&
      (!status || r.status === status) &&
      (!driverId || String(r.driverId) === driverId) &&
      (!quick || (quick === "active" && r.status === "On Process") || (quick === "delayed" && r.status === "Delayed")
        || (quick === "overdue" && isOverdue(r)) || (quick === "delivered" && r.status === "Delivered")) &&
      [r.product?.name, r.shipmentNo, r.origin?.name, r.destination?.name, r.driver?.username, `#${r.id}`]
        .some((v) => (v || "").toLowerCase().includes(q)));
  }, [rows, direction, status, driverId, quick, search]);

  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const current = Math.min(page, pages);
  const pageRows = shown.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const resetPage = (fn) => (v) => { fn(v); setPage(1); };

  const submitShipment = async (data) => {
    const res = await createShipment(data);
    if (res.success) {
      setFormOpen(false);
      setToast({ message: res.message, type: "success" });
      load();
    } else {
      setToast({ message: res.message, type: "error" });
    }
    return res;
  };

  const sel = { border: "1px solid #e2e8f0", borderRadius: 8, padding: "7px 10px", fontSize: 13, color: "#1e293b", background: "white", outline: "none" };

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col gap-5">

          {/* Ringkasan — klik untuk memfilter */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
            <SummaryCard icon={Truck} label="On Process" value={counts.active} color="#d97706" bg="#fef3c7"
              active={quick === "active"} onClick={() => resetPage(setQuick)(quick === "active" ? "" : "active")} />
            <SummaryCard icon={AlertTriangle} label="Delayed (issue reported)" value={counts.delayed} color="#ef4444" bg="#fee2e2"
              active={quick === "delayed"} onClick={() => resetPage(setQuick)(quick === "delayed" ? "" : "delayed")} />
            <SummaryCard icon={Clock} label="Past ETA, not finished" value={counts.overdue} color="#7c3aed" bg="#ede9fe"
              active={quick === "overdue"} onClick={() => resetPage(setQuick)(quick === "overdue" ? "" : "overdue")} />
            <SummaryCard icon={CheckCircle2} label="Delivered" value={counts.delivered} color="#10b981" bg="#d1fae5"
              active={quick === "delivered"} onClick={() => resetPage(setQuick)(quick === "delivered" ? "" : "delivered")} />
          </div>

          {/* Kotak tabel mengisi sisa tinggi layar: judul & filter diam, hanya isi tabel yang di-scroll,
              baris halaman (Prev/Next) selalu kelihatan di bawah. min-h supaya di layar pendek tidak terlalu sempit. */}
          <div className="bg-white rounded-xl overflow-hidden flex flex-col flex-1 min-h-[420px]" style={{ border: "1px solid #e2e8f0" }}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 shrink-0" style={{ borderBottom: "1px solid #f1f5f9" }}>
              <div>
                <span className="text-sm font-bold" style={{ color: "#1e293b" }}>Shipments</span>
                <p className="text-xs" style={{ color: "#94a3b8" }}>Inbound: factory → warehouse · Outbound: warehouse → customer</p>
              </div>
              <div className="flex items-center gap-2">
                {lastUpdate && (
                  <span className="text-[11px] hidden md:inline" style={{ color: "#94a3b8" }}>
                    Auto-refresh · updated {lastUpdate.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                )}
                <button onClick={() => exportToExcel({ columns: EXPORT_COLUMNS, data: shown, fileName: "Order_Tracking", sheetName: "Order Tracking" })}
                  disabled={shown.length === 0}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-40"
                  style={{ background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" }}>
                  <Download size={13} /> Export Excel
                </button>
                <button onClick={() => load()} disabled={loading} className="p-2 rounded-lg disabled:opacity-50" style={{ border: "1px solid #e2e8f0", color: "#475569" }} title="Refresh">
                  <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                </button>
                {isAdmin && (
                  <button onClick={() => setFormOpen(true)} className="inline-flex items-center gap-2 text-white text-sm font-semibold px-4 py-2 rounded-lg" style={{ background: "#2563eb" }}>
                    <Plus size={14} /> New Shipment
                  </button>
                )}
              </div>
            </div>

            {/* Filter */}
            <div className="px-6 py-3 flex flex-wrap items-center gap-3 shrink-0" style={{ borderBottom: "1px solid #f1f5f9", background: "#f8fafc" }}>
              <div className="flex gap-1.5">
                {[{ key: "", label: "All" }, ...DIRECTIONS].map((d) => (
                  <button key={d.key} onClick={() => resetPage(setDirection)(d.key)} className="text-xs font-semibold px-3 py-1.5 rounded-full"
                    style={direction === d.key ? { background: "#2563eb", color: "white" } : { background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>
                    {d.arrow ? `${d.arrow} ` : ""}{d.label}
                  </button>
                ))}
              </div>
              <select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} style={sel}>
                <option value="">All status</option>
                {TRACKING_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={driverId} onChange={(e) => resetPage(setDriverId)(e.target.value)} style={sel}>
                <option value="">All drivers</option>
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.username}</option>)}
              </select>
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2" size={14} style={{ color: "#94a3b8" }} />
                <input value={search} onChange={(e) => resetPage(setSearch)(e.target.value)} placeholder="Product, delivery note, place..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg outline-none" style={{ border: "1px solid #e2e8f0", background: "white", color: "#1e293b" }} />
              </div>
              <span className="text-xs ml-auto" style={{ color: "#94a3b8" }}>
                <strong style={{ color: "#2563eb" }}>{shown.length}</strong> shipments
              </span>
            </div>

            <div ref={scrollRef} className="overflow-auto flex-1 min-h-0">
              <table className="w-full">
                {/* sticky: judul kolom tetap di atas waktu tabel di-scroll */}
                <thead className="sticky top-0 z-10" style={{ background: "#f8fafc", boxShadow: "0 1px 0 #e2e8f0" }}>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                    {["Shipment", "Product", "Qty", "Route", "Driver", "ETA", "Progress", "Status"].map((h) => (
                      <th key={h} className={th} style={{ color: "#64748b" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!loading && pageRows.length === 0 && (
                    <tr><td colSpan={8} className="px-6 py-12 text-center text-sm" style={{ color: "#94a3b8" }}>No shipments match the filter</td></tr>
                  )}
                  {pageRows.map((r) => (
                    <tr key={r.id} onClick={() => setDetailId(r.id)} className="cursor-pointer hover:bg-slate-50" style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td className="px-4 py-3">
                        <DirectionTag direction={r.direction} />
                        <span className="block text-xs mt-1 whitespace-nowrap" style={{ color: "#64748b" }}>{r.shipmentNo || `Order #${r.id}`}</span>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold min-w-[200px]" style={{ color: "#1e293b" }}>
                        {r.product?.name}
                        <span className="block text-xs font-normal" style={{ color: "#94a3b8" }}>{r.brand?.name}</span>
                      </td>
                      <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: "#1e293b" }}>
                        {r.qtyLoaded ?? r.qtyOrder} ctn
                        {r.qtyDamaged > 0 && <span className="block text-xs" style={{ color: "#ef4444" }}>{r.qtyDamaged} damaged</span>}
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "#475569" }}>
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                          {r.origin?.name || "—"} <ArrowRight size={12} style={{ color: "#94a3b8" }} />
                        </span>
                        <span className="font-semibold">{r.destination?.name || "—"}</span>
                        {r.destination?.city && <span style={{ color: "#94a3b8" }}> · {r.destination.city}</span>}
                      </td>
                      <td className="px-4 py-3 text-sm" style={{ color: "#1e293b" }}>{r.driver?.username || "—"}</td>
                      <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: isOverdue(r) ? "#ef4444" : "#1e293b", fontWeight: isOverdue(r) ? 700 : 400 }}>
                        {fmtDay(r.eta)}
                        {isOverdue(r) && <span className="block text-[11px]">past ETA</span>}
                      </td>
                      <td className="px-4 py-3"><MiniProgress step={r.trackingStep} status={r.status} /></td>
                      <td className="px-4 py-3"><StatusChip value={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between px-6 py-3 shrink-0" style={{ borderTop: "1px solid #f1f5f9" }}>
              <span className="text-xs" style={{ color: "#94a3b8" }}>
                {shown.length ? `Showing ${(current - 1) * PER_PAGE + 1}–${Math.min(current * PER_PAGE, shown.length)} of ${shown.length}` : "No data"}
              </span>
              <div className="flex items-center gap-1">
                <button disabled={current <= 1} onClick={() => setPage(current - 1)}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg disabled:opacity-30"
                  style={{ border: "1px solid #e2e8f0", color: "#475569" }}><ChevronLeft size={14} /> Prev</button>
                {Array.from({ length: pages }, (_, i) => i + 1)
                  .filter((n) => n === 1 || n === pages || Math.abs(n - current) <= 1)
                  .map((n, i, arr) => (
                    <span key={n} className="flex items-center gap-1">
                      {i > 0 && n - arr[i - 1] > 1 && <span className="text-xs px-1" style={{ color: "#94a3b8" }}>…</span>}
                      <button onClick={() => setPage(n)} className="min-w-[30px] text-xs font-semibold px-2 py-1.5 rounded-lg"
                        style={n === current ? { background: "#2563eb", color: "white" } : { border: "1px solid #e2e8f0", color: "#475569" }}>{n}</button>
                    </span>
                  ))}
                <button disabled={current >= pages} onClick={() => setPage(current + 1)}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg disabled:opacity-30"
                  style={{ border: "1px solid #e2e8f0", color: "#475569" }}>Next <ChevronRight size={14} /></button>
              </div>
            </div>
          </div>
        </main>
      </div>

      <ShipmentDetail id={detailId} refreshKey={refreshKey} isAdmin={isAdmin} onClose={() => setDetailId(null)}
        onChanged={(msg) => { setToast({ message: msg, type: "success" }); load(); }} />
      <FormShipment isOpen={formOpen} onClose={() => setFormOpen(false)} onSubmit={submitShipment} />
      <Toast isOpen={!!toast} message={toast?.message} type={toast?.type} onClose={() => setToast(null)} duration={3000} />
    </div>
  );
}