/**
 * OrderTrackingCard.jsx — kartu "Leadtime & Order Tracking" di Dashboard (1 kartu, ringkas).
 *   Kiri        : SEMUA surat jalan yang masih On Process / Delayed (LIVE), bisa di-scroll & difilter:
 *                 On the road (sudah diterima driver) / Not started (belum diterima). Yang bermasalah di atas. Klik → detail SJ.
 *   Kanan atas  : status pesanan Leadtime — On Process / Delivered / Delayed (ikut filter Tahun/Bulan Dashboard)
 *   Kanan bawah : Fulfillment surat jalan yang selesai di periode itu (qty diterima ÷ qty SJ) + tepat waktu
 * Surat jalan refresh otomatis tiap 60 detik.
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Truck, ChevronRight, AlertTriangle, CheckCircle2, MapPin, ShieldAlert } from "lucide-react";
import { getShipments, getDriverKpi } from "../../services/trackingService";
import { DIRECTION, STEPS, LAST_STEP, currentStop, etaWarning, isActiveSJ, fmtDayShort, fmtRp, fmtPctFloor, todayIso, addDaysIso, FM_STATUS } from "../../constants/tracking";
import { ACCOUNT_PATH } from "../../constants/accounts";

const LIST_FILTERS = [
  { key: "all", label: "All" },
  { key: "road", label: "On the road" },
  { key: "waiting", label: "Not started" },
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const periodText = (p) => (!p ? "All time" : p.length === 4 ? p : `${MONTHS[parseInt(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`);
// "2026-11" → 1–30 Nov · "2026" → 1 Jan–31 Des · "" → semua
const periodRange = (p) => {
  if (!p) return {};
  if (p.length === 4) return { from: `${p}-01-01`, to: `${p}-12-31` };
  const [y, m] = p.split("-").map(Number);
  return { from: `${p}-01`, to: `${p}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}` };
};
const toneOnTime = (v) => (v == null ? "#94a3b8" : v >= 90 ? "#059669" : v >= 75 ? "#d97706" : "#dc2626");

const LT_STATUS = [
  { status: "On Process", color: "#d97706", bg: "#fef3c7", icon: Truck },
  { status: "Delivered",  color: "#059669", bg: "#d1fae5", icon: CheckCircle2 },
  { status: "Delayed",    color: "#dc2626", bg: "#fee2e2", icon: AlertTriangle },
];

function TruckRow({ n, onOpen }) {
  const stop = currentStop(n) || (n.stops || []).find((s) => s.status === "cancelled");
  const warn = etaWarning(n) || n.status === "Delayed" || n.status === "Returning";
  const fm = FM_STATUS[n.fmStatus];
  const dir = DIRECTION[n.direction];
  const waiting = n.trackingStep === 1;
  const color = warn ? "#ef4444" : waiting ? "#a78bfa" : "#2563eb";
  return (
    <button onClick={() => onOpen(n.id)} className="w-full rounded-xl p-3 text-left flex flex-col gap-2 transition-all hover:shadow-sm"
      style={{ border: `1px solid ${warn ? "#fecaca" : "#e2e8f0"}`, background: warn ? "#fffafa" : "white" }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0" style={{ background: dir?.bg, color: dir?.color }}>{dir?.arrow} {dir?.label}</span>
          <span className="text-sm font-semibold whitespace-nowrap" style={{ color: "#1e293b" }}>{n.sjNo}</span>
        </div>
        {n.status === "Returning"
          ? <span className="text-xs font-bold whitespace-nowrap" style={{ color: "#be185d" }}>Returning</span>
          : <span className="text-xs font-bold whitespace-nowrap" style={{ color: warn ? "#dc2626" : "#475569" }}>ETA {fmtDayShort(stop?.eta)}</span>}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs" style={{ color: "#64748b" }}>
        <span className="flex items-center gap-1 min-w-0"><MapPin size={11} className="shrink-0" /><span className="truncate">{stop?.destination?.name || "—"}</span></span>
        {n.driver
          ? <span className="whitespace-nowrap">{n.driver.username} · {n.vehicle?.type ? `${n.vehicle.type} ` : ""}{n.vehiclePlate}</span>
          : <span className="whitespace-nowrap font-semibold" style={{ color: "#7c3aed" }}>Needs a driver</span>}
      </div>
      <div className="flex items-center gap-2">
        <div className="flex gap-0.5 flex-1">
          {STEPS.map((s) => <div key={s.no} className="h-1.5 flex-1 rounded-full" style={{ background: s.no <= n.trackingStep ? color : "#e2e8f0" }} />)}
        </div>
        <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: fm ? fm.color : warn ? "#dc2626" : "#64748b" }}>
          {fm ? fm.short : waiting ? (n.driver ? "Not accepted yet" : "Not started") : `${n.trackingStep}/${LAST_STEP} ${STEPS[n.trackingStep - 1]?.short}`}
        </span>
      </div>
    </button>
  );
}

export default function OrderTrackingCard({ leadtimes = [], periodPrefix = "" }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [kpi, setKpi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listFilter, setListFilter] = useState("all");

  // Surat jalan live (refresh 60 detik)
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const res = await getShipments({ from: addDaysIso(todayIso(), -45) });
      if (!alive) return;
      if (res.success) setRows(res.data);
      setLoading(false);
    };
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  // Fulfillment & tepat waktu: SJ yang selesai di periode filter
  useEffect(() => {
    let alive = true;
    getDriverKpi(periodRange(periodPrefix)).then((r) => { if (alive && r.success) setKpi(r.data); });
    return () => { alive = false; };
  }, [periodPrefix]);

  // Semua SJ yang belum selesai: bermasalah dulu, lalu yang sudah jalan, lalu yang belum mulai; masing-masing urut ETA
  const active = useMemo(() => {
    const problem = (n) => Number(etaWarning(n) || n.status === "Delayed" || n.status === "Returning");
    return rows.filter(isActiveSJ).sort((a, b) => problem(b) - problem(a)
      || Number(b.trackingStep >= 2) - Number(a.trackingStep >= 2)
      || (currentStop(a)?.eta || "").localeCompare(currentStop(b)?.eta || ""));
  }, [rows]);
  const count = {
    all: active.length,
    road: active.filter((n) => n.trackingStep >= 2).length,
    waiting: active.filter((n) => n.trackingStep === 1).length,
    problem: active.filter((n) => etaWarning(n) || n.status === "Delayed").length,
  };
  const shown = active.filter((n) => listFilter === "all" || (listFilter === "road" ? n.trackingStep >= 2 : n.trackingStep === 1));
  const fmPending = rows.filter((n) => n.fmStatus === "requested").length;

  const ful = useMemo(() => {
    const sum = (k) => kpi.reduce((a, r) => a + (r[k] || 0), 0);
    const ordered = sum("ordered"); const received = sum("received");
    const onTime = sum("onTime"); const late = sum("late");
    return {
      trips: sum("trips"), ordered, received, short: sum("short"), damaged: sum("damaged"), penalty: sum("penalty"),
      pct: ordered ? (received / ordered) * 100 : null,
      onTimePct: onTime + late ? (onTime / (onTime + late)) * 100 : null,
    };
  }, [kpi]);

  const openSJ = (id) => navigate("/order-tracking", { state: { openId: id } });
  const openLeadtime = () => navigate(ACCOUNT_PATH.indomaret, { state: { tab: "leadtime" } });

  return (
    <div className="bg-white rounded-xl" style={{ border: "1px solid #e2e8f0" }}>
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: "#dbeafe" }}><Truck size={15} style={{ color: "#2563eb" }} /></div>
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Leadtime & Order Tracking</span>
          {fmPending > 0 && (
            <button onClick={() => navigate("/order-tracking", { state: { quick: "fm" } })} className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: "#fef3c7", color: "#b45309" }}>
              <ShieldAlert size={12} /> {fmPending} force majeure to review
            </button>
          )}
        </div>
        <button onClick={() => navigate("/order-tracking")} className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "#2563eb" }}>
          Open Order Tracking <ChevronRight size={14} />
        </button>
      </div>

      <div className="p-5 grid grid-cols-5 gap-5">
        {/* Kiri: semua SJ yang masih On Process (scroll) */}
        <div className="col-span-2 flex flex-col gap-3 min-h-[320px]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>On process · live</span>
            <span className="text-[11px]" style={{ color: "#94a3b8" }}>
              {loading ? "" : <><strong style={{ color: "#1e293b" }}>{count.all}</strong> surat jalan{count.problem ? <> · <strong style={{ color: "#dc2626" }}>{count.problem}</strong> need attention</> : ""}</>}
            </span>
          </div>
          <div className="flex gap-1.5">
            {LIST_FILTERS.map((f) => (
              <button key={f.key} onClick={() => setListFilter(f.key)} className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
                style={listFilter === f.key ? { background: "#2563eb", color: "white" } : { background: "#f1f5f9", color: "#475569" }}>
                {f.label} <span style={{ opacity: 0.75 }}>{loading ? "" : count[f.key]}</span>
              </button>
            ))}
          </div>
          {/* Tinggi daftar mengikuti kolom kanan; isinya di-scroll */}
          <div className="relative flex-1">
            <div className="absolute inset-0 overflow-y-auto flex flex-col gap-2.5 pr-1">
              {loading && <p className="py-8 text-center text-xs" style={{ color: "#94a3b8" }}>Loading...</p>}
              {!loading && shown.length === 0 && (
                <div className="rounded-xl py-8 text-center text-xs" style={{ border: "1px dashed #e2e8f0", color: "#94a3b8" }}>Nothing here right now</div>
              )}
              {shown.map((n) => <TruckRow key={n.id} n={n} onOpen={openSJ} />)}
            </div>
          </div>
        </div>

        {/* Kanan: status leadtime + fulfillment */}
        <div className="col-span-3 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>{periodText(periodPrefix)}</span>
            <button onClick={openLeadtime} className="text-[11px] font-semibold" style={{ color: "#2563eb" }}>Open Leadtime →</button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {LT_STATUS.map(({ status, color, bg, icon }) => {
              const Icon = icon;
              const count = leadtimes.filter((r) => r.status === status).length;
              return (
                <button key={status} onClick={openLeadtime} className="rounded-xl p-4 flex flex-col gap-1 text-left" style={{ background: bg }}>
                  <Icon size={16} style={{ color }} />
                  <span className="text-2xl font-bold leading-none mt-1" style={{ color }}>{count}</span>
                  <span className="text-xs font-semibold" style={{ color }}>{status}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl p-4 flex-1 flex flex-col gap-3" style={{ background: "#f8fafc" }}>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Fulfillment</p>
                <p className="text-3xl font-bold leading-tight" style={{ color: ful.pct != null && ful.pct < 100 ? "#c2410c" : "#059669" }}>{fmtPctFloor(ful.pct)}</p>
              </div>
              <p className="text-xs text-right" style={{ color: "#64748b" }}>
                <strong style={{ color: "#1e293b" }}>{ful.received.toLocaleString("id-ID")}</strong> of {ful.ordered.toLocaleString("id-ID")} cartons received
                <span className="block" style={{ color: "#94a3b8" }}>{ful.trips} surat jalan completed</span>
              </p>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "#e2e8f0" }}>
              <div className="h-full rounded-full" style={{ width: `${ful.pct ?? 0}%`, background: ful.pct != null && ful.pct < 100 ? "#f97316" : "#10b981" }} />
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div><p style={{ color: "#94a3b8" }}>Short</p><p className="font-bold" style={{ color: ful.short ? "#d97706" : "#1e293b" }}>{ful.short}</p></div>
              <div><p style={{ color: "#94a3b8" }}>Damaged</p><p className="font-bold" style={{ color: ful.damaged ? "#dc2626" : "#1e293b" }}>{ful.damaged}</p></div>
              <div><p style={{ color: "#94a3b8" }}>On time</p><p className="font-bold" style={{ color: toneOnTime(ful.onTimePct) }}>{fmtPctFloor(ful.onTimePct)}</p></div>
              <div><p style={{ color: "#94a3b8" }}>Penalty</p><p className="font-bold" style={{ color: ful.penalty ? "#dc2626" : "#1e293b" }}>{ful.penalty ? fmtRp(ful.penalty) : "—"}</p></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}