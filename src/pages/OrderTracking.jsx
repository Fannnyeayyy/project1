/**
 * OrderTracking.jsx — daftar SURAT JALAN (1 baris = 1 SJ = 1 truk, berisi banyak SKU)
 *   Sell In  : Pabrik → Gudang, dibuat otomatis dari pesanan Leadtime
 *   Sell Out : Gudang → Customer, dibuat admin (bisa multi-drop)
 *   - Admin : buat SJ Sell Out, pilih driver, batalkan
 *   - Staff : hanya lihat
 * Klik satu baris → panel detail: semua SKU per tujuan, % pemenuhan, kurang/rusak, denda, foto, riwayat,
 * dan keputusan force majeure (admin). ETA lewat / dimundurkan driver ditandai merah.
 * Tab "Live Map": posisi truk dari GPS HP driver (tiap 10 menit selama di jalan) + daftar truk aktif.
 * Tab "Driver KPI": tepat waktu, pemenuhan, kurang/rusak, denda per driver.
 * Data refresh otomatis tiap 30 detik.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import {
  Plus, Search, RefreshCw, Truck, AlertTriangle, Clock, UserX, ChevronLeft, ChevronRight, ArrowRight, Download,
  ShieldAlert, ClipboardList, Gauge, Map as MapIcon,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import Toast from "../components/Toast";
import StatusChip from "../components/detail/StatusChip";
import { DirectionTag } from "../components/tracking/TrackingTimeline";
import ShipmentDetail from "../components/tracking/ShipmentDetail";
import DriverKpi from "../components/tracking/DriverKpi";
import LiveMapPanel from "../components/tracking/LiveMapPanel";
import FormShipment from "../models/FormShipment";
import { getShipments, getDrivers, createShipment } from "../services/trackingService";
import {
  DIRECTIONS, DIRECTION, TRACKING_STATUS, LAST_STEP, STEPS, stepLabel, sjTotals, fmtPct, fmtRp, fmtDayShort,
  isActiveSJ, isLateSJ, currentStop, cutoffOf, etaWarning, FM_STATUS,
} from "../constants/tracking";
import { currentRole } from "../constants/roles";
import { exportToExcel } from "../utils/exportExcel";

const PER_PAGE = 10;
const th = "px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest whitespace-nowrap";
const routeText = (n) => {
  const dests = (n.stops || []).map((s) => s.destination?.name).filter(Boolean);
  return `${n.origin?.name || "—"} → ${dests.join(" → ")}`;
};
const nextEtaStop = (n) => currentStop(n) || (n.stops || [])[n.stops.length - 1];

// Kolom file Excel (mengikuti filter yang sedang aktif)
const EXPORT_COLUMNS = [
  { key: "sjNo", label: "Surat Jalan" },
  { key: "direction", label: "Type", render: (v) => DIRECTION[v]?.label || v },
  { key: "departDate", label: "Depart" },
  { key: "route", label: "Route", render: (_, r) => routeText(r) },
  { key: "skus", label: "SKU", render: (_, r) => sjTotals(r).skus },
  { key: "ordered", label: "Qty SJ", render: (_, r) => sjTotals(r).ordered },
  { key: "received", label: "Qty Received", render: (_, r) => (sjTotals(r).pct != null ? sjTotals(r).received : "") },
  { key: "short", label: "Short", render: (_, r) => sjTotals(r).short || "" },
  { key: "damaged", label: "Damaged", render: (_, r) => sjTotals(r).damaged || "" },
  { key: "pct", label: "Fulfillment %", render: (_, r) => (sjTotals(r).pct != null ? Number(sjTotals(r).pct.toFixed(1)) : "") },
  { key: "driver", label: "Driver", render: (_, r) => r.driver?.username || "" },
  { key: "vehiclePlate", label: "Truck", render: (v, r) => (r.vehicle ? `${r.vehicle.type} ${r.vehicle.plate}` : v || "") },
  { key: "fill", label: "Truck Fill %", render: (_, r) => (r.vehicle ? Math.round(((r.items || []).reduce((a, x) => a + x.qtyOrder, 0) / r.vehicle.capacity) * 100) : "") },
  { key: "eta", label: "ETA", render: (_, r) => nextEtaStop(r)?.eta || "" },
  { key: "cutoff", label: "Auto-cancel Date", render: (_, r) => (isActiveSJ(r) ? cutoffOf(r) || "" : "") },
  { key: "autoCancelled", label: "Auto-cancelled", render: (v) => (v ? "Yes" : "") },
  { key: "trackingStep", label: "Step", render: (v) => `${v}/${LAST_STEP} ${stepLabel(v)}` },
  { key: "status", label: "Status" },
  { key: "penalty", label: "Driver Penalty (Rp)", render: (v) => v || "" },
  { key: "fmStatus", label: "Force Majeure", render: (v) => (v === "none" ? "" : v) },
];

function MiniProgress({ step, status }) {
  const color = status === "Cancelled" ? "#94a3b8" : status === "Delayed" ? "#ef4444" : status?.startsWith("Delivered") ? "#10b981" : "#2563eb";
  return (
    <div className="min-w-[120px]">
      <div className="flex gap-0.5">
        {STEPS.map((s) => <div key={s.no} className="h-1.5 flex-1 rounded-full" style={{ background: s.no <= step ? color : "#e2e8f0" }} />)}
      </div>
      <span className="text-[11px] whitespace-nowrap" style={{ color: "#64748b" }}>{step}/{LAST_STEP} · {STEPS[step - 1]?.short}</span>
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
  const location = useLocation();
  const [rows, setRows] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState("");
  // Dibuka dari Dashboard bisa membawa tab (view) / filter cepat (quick)
  const [view, setView] = useState(location.state?.view || "sj"); // sj | map | kpi
  const [quick, setQuick] = useState(location.state?.quick || ""); // active | delayed | late | fm | nodriver
  const [driverId, setDriverId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPageRaw] = useState(1);
  const scrollRef = useRef(null);
  const setPage = (n) => { setPageRaw(n); scrollRef.current?.scrollTo({ top: 0 }); };
  // Dibuka dari Dashboard / Leadtime / Kartu Stok → panel SJ itu langsung terbuka
  const [detailId, setDetailId] = useState(location.state?.openId || null);
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [lastUpdate, setLastUpdate] = useState(null);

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
    const timer = setInterval(() => { if (!document.hidden) load(true); }, 30000);
    return () => clearInterval(timer);
  }, []);

  const counts = useMemo(() => ({
    active: rows.filter((r) => r.status === "On Process").length,
    delayed: rows.filter((r) => r.status === "Delayed" || r.status === "Returning").length,
    late: rows.filter(etaWarning).length,
    fm: rows.filter((r) => r.fmStatus === "requested").length,
    nodriver: rows.filter((r) => isActiveSJ(r) && !r.driverId).length,
  }), [rows]);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) =>
      (!direction || r.direction === direction) &&
      (!status || r.status === status) &&
      (!driverId || String(r.driverId) === driverId) &&
      (!quick || (quick === "active" && r.status === "On Process") || (quick === "delayed" && (r.status === "Delayed" || r.status === "Returning"))
        || (quick === "late" && etaWarning(r)) || (quick === "fm" && r.fmStatus === "requested") || (quick === "nodriver" && isActiveSJ(r) && !r.driverId)) &&
      [r.sjNo, r.vehiclePlate, r.vehicle?.type, r.driver?.username, routeText(r), ...(r.items || []).map((i) => i.product?.name)]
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
    } else setToast({ message: res.message, type: "error" });
    return res;
  };

  const sel = { border: "1px solid #e2e8f0", borderRadius: 8, padding: "7px 10px", fontSize: 13, color: "#1e293b", background: "white", outline: "none" };
  const toggle = (k) => { setView("sj"); resetPage(setQuick)(quick === k ? "" : k); };
  const pickDriver = (id) => { setView("sj"); setQuick(""); setStatus(""); setDirection(""); setSearch(""); resetPage(setDriverId)(String(id)); };

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col gap-5">

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 shrink-0">
            <SummaryCard icon={Truck} label="On Process" value={counts.active} color="#d97706" bg="#fef3c7" active={quick === "active"} onClick={() => toggle("active")} />
            <SummaryCard icon={AlertTriangle} label="Delayed / Returning" value={counts.delayed} color="#ef4444" bg="#fee2e2" active={quick === "delayed"} onClick={() => toggle("delayed")} />
            <SummaryCard icon={Clock} label="Past ETA" value={counts.late} color="#dc2626" bg="#fee2e2" active={quick === "late"} onClick={() => toggle("late")} />
            <SummaryCard icon={ShieldAlert} label="Force majeure to review" value={counts.fm} color="#b45309" bg="#fef3c7" active={quick === "fm"} onClick={() => toggle("fm")} />
            <SummaryCard icon={UserX} label="Needs a driver" value={counts.nodriver} color="#7c3aed" bg="#ede9fe" active={quick === "nodriver"} onClick={() => toggle("nodriver")} />
          </div>

          <div className="flex gap-1 p-1 rounded-xl bg-white self-start shrink-0" style={{ border: "1px solid #e2e8f0" }}>
            {[{ key: "sj", label: "Surat Jalan", icon: ClipboardList }, { key: "map", label: "Live Map", icon: MapIcon }, { key: "kpi", label: "Driver KPI", icon: Gauge }].map(({ key, label, icon }) => {
              const Icon = icon;
              return (
                <button key={key} onClick={() => setView(key)} className="px-4 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5"
                  style={view === key ? { background: "#2563eb", color: "white" } : { color: "#64748b" }}>
                  <Icon size={14} /> {label}
                </button>
              );
            })}
          </div>

          {view === "map" && <LiveMapPanel onOpen={setDetailId} />}
          {view === "kpi" && <DriverKpi onPickDriver={pickDriver} />}

          {/* Kotak tabel mengisi sisa tinggi layar: judul & filter diam, isi tabel di-scroll, pagination selalu kelihatan */}
          {view === "sj" && (
          <div className="bg-white rounded-xl overflow-hidden flex flex-col flex-1 min-h-[420px]" style={{ border: "1px solid #e2e8f0" }}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 shrink-0" style={{ borderBottom: "1px solid #f1f5f9" }}>
              <div>
                <span className="text-sm font-bold" style={{ color: "#1e293b" }}>Surat Jalan</span>
                <p className="text-xs" style={{ color: "#94a3b8" }}>1 SJ = 1 truck · Sell In is created automatically from Leadtime orders</p>
              </div>
              <div className="flex items-center gap-2">
                {lastUpdate && (
                  <span className="text-[11px] hidden md:inline" style={{ color: "#94a3b8" }}>
                    Auto-refresh · updated {lastUpdate.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                )}
                <button onClick={() => exportToExcel({ columns: EXPORT_COLUMNS, data: shown, fileName: "Surat_Jalan", sheetName: "Surat Jalan" })}
                  disabled={shown.length === 0} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-40"
                  style={{ background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" }}>
                  <Download size={13} /> Export Excel
                </button>
                <button onClick={() => load()} disabled={loading} className="p-2 rounded-lg disabled:opacity-50" style={{ border: "1px solid #e2e8f0", color: "#475569" }} title="Refresh">
                  <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                </button>
                {isAdmin && (
                  <button onClick={() => setFormOpen(true)} className="inline-flex items-center gap-2 text-white text-sm font-semibold px-4 py-2 rounded-lg" style={{ background: "#2563eb" }}>
                    <Plus size={14} /> New Sell Out SJ
                  </button>
                )}
              </div>
            </div>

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
                <input value={search} onChange={(e) => resetPage(setSearch)(e.target.value)} placeholder="SJ no., SKU, place, plate..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg outline-none" style={{ border: "1px solid #e2e8f0", background: "white", color: "#1e293b" }} />
              </div>
              <span className="text-xs ml-auto" style={{ color: "#94a3b8" }}><strong style={{ color: "#2563eb" }}>{shown.length}</strong> surat jalan</span>
            </div>

            <div ref={scrollRef} className="overflow-auto flex-1 min-h-0">
              <table className="w-full">
                <thead className="sticky top-0 z-10" style={{ background: "#f8fafc", boxShadow: "0 1px 0 #e2e8f0" }}>
                  <tr>
                    {["Surat Jalan", "Route", "Load", "Driver", "ETA", "Progress", "Fulfillment", "Status"].map((h) => (
                      <th key={h} className={th} style={{ color: "#64748b" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!loading && pageRows.length === 0 && (
                    <tr><td colSpan={8} className="px-6 py-12 text-center text-sm" style={{ color: "#94a3b8" }}>No surat jalan match the filter</td></tr>
                  )}
                  {pageRows.map((r) => {
                    const t = sjTotals(r);
                    const late = isLateSJ(r);
                    const warn = etaWarning(r);
                    const fm = FM_STATUS[r.fmStatus];
                    const stop = nextEtaStop(r);
                    return (
                      <tr key={r.id} onClick={() => setDetailId(r.id)} className="cursor-pointer hover:bg-slate-50" style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td className="px-4 py-3">
                          <DirectionTag direction={r.direction} />
                          <span className="block text-sm font-semibold mt-1 whitespace-nowrap" style={{ color: "#1e293b" }}>{r.sjNo}</span>
                          <span className="block text-[11px]" style={{ color: "#94a3b8" }}>departs {fmtDayShort(r.departDate)}</span>
                        </td>
                        <td className="px-4 py-3 text-xs min-w-[220px]" style={{ color: "#475569" }}>
                          <span className="flex items-center gap-1.5">{r.origin?.name} <ArrowRight size={12} style={{ color: "#94a3b8" }} /></span>
                          <span className="font-semibold">{r.stops?.[0]?.destination?.name}</span>
                          {r.stops?.length > 1 && <span className="ml-1 text-[11px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#e0f2fe", color: "#0369a1" }}>+{r.stops.length - 1} stops</span>}
                        </td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: "#1e293b" }}>
                          <strong>{t.skus}</strong> SKU
                          <span className="block text-xs" style={{ color: "#64748b" }}>{t.ordered} ctn</span>
                        </td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap">
                          {r.driver ? (
                            <>
                              <span style={{ color: "#1e293b" }}>{r.driver.username}</span>
                              <span className="block text-[11px]" style={{ color: "#94a3b8" }}>{r.vehicle ? `${r.vehicle.type} ${r.vehicle.plate}` : r.vehiclePlate}</span>
                            </>
                          ) : <span className="text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: "#ede9fe", color: "#6d28d9" }}>Needs driver</span>}
                        </td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: warn ? "#dc2626" : "#1e293b", fontWeight: warn ? 700 : 400 }}>
                          {fmtDayShort(stop?.eta)}
                          {r.status === "Returning" ? <span className="block text-[11px]" style={{ color: "#be185d" }}>returning</span>
                            : late ? <span className="block text-[11px]">past ETA · cancels {fmtDayShort(cutoffOf(r))}</span> : null}
                          {r.autoCancelled && <span className="block text-[11px] font-bold" style={{ color: "#64748b" }}>auto-cancelled</span>}
                        </td>
                        <td className="px-4 py-3"><MiniProgress step={r.trackingStep} status={r.status} /></td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap">
                          <span style={{ color: t.pct == null ? "#94a3b8" : t.pct < 100 ? "#c2410c" : "#059669", fontWeight: 700 }}>{fmtPct(t.pct)}</span>
                          {(t.short > 0 || t.damaged > 0) && (
                            <span className="block text-[11px]" style={{ color: "#c2410c" }}>
                              {t.short ? `${t.short} short` : ""}{t.short && t.damaged ? " · " : ""}{t.damaged ? `${t.damaged} dmg` : ""}
                            </span>
                          )}
                          {r.penalty > 0 && <span className="block text-[11px]" style={{ color: "#dc2626" }}>fine {fmtRp(r.penalty)}</span>}
                        </td>
                        <td className="px-4 py-3">
                          <StatusChip value={r.status} />
                          {fm && <span className="block text-[10px] font-bold mt-1" style={{ color: fm.color }}>{fm.short}</span>}
                        </td>
                      </tr>
                    );
                  })}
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
          )}
        </main>
      </div>

      <ShipmentDetail id={detailId} refreshKey={refreshKey} isAdmin={isAdmin} onClose={() => setDetailId(null)}
        onChanged={(msg) => { setToast({ message: msg, type: "success" }); load(true); }} />
      <FormShipment isOpen={formOpen} onClose={() => setFormOpen(false)} onSubmit={submitShipment} />
      <Toast isOpen={!!toast} message={toast?.message} type={toast?.type} onClose={() => setToast(null)} duration={3500} />
    </div>
  );
}