/**
 * OrderTrackingCard.jsx — kartu "Leadtime & Order Tracking" di Dashboard.
 *   Kiri        : LIVE MAP — posisi semua truk yang SJ-nya masih aktif (HP driver kirim GPS tiap 10 menit),
 *                 filter: All / On the road / Need attention / Not started. Klik truk → info + tombol detail SJ.
 *   Kanan atas  : status pesanan Leadtime — On Process / Delivered / Delayed (ikut filter Tahun/Bulan Dashboard)
 *   Kanan bawah : daftar truk aktif (ikut filter peta), yang bermasalah di atas. Klik → peta terbang ke truk itu.
 * Data peta refresh otomatis tiap 30 detik.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Truck, ChevronRight, AlertTriangle, CheckCircle2, MapPin, ShieldAlert, Store } from "lucide-react";
import { DIRECTION, STEPS, LAST_STEP, currentStop, fmtDayShort, FM_STATUS } from "../../constants/tracking";
import { ACCOUNT_PATH } from "../../constants/accounts";
import LiveMap, { LiveLegend } from "../tracking/LiveMap";
import { useLiveMap, LIVE_FILTERS, truckState, positionText } from "../../utils/liveMap";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const periodText = (p) => (!p ? "All time" : p.length === 4 ? p : `${MONTHS[parseInt(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`);

const LT_STATUS = [
  { status: "On Process", color: "#d97706", bg: "#fef3c7", icon: Truck },
  { status: "Delivered",  color: "#059669", bg: "#d1fae5", icon: CheckCircle2 },
  { status: "Delayed",    color: "#dc2626", bg: "#fee2e2", icon: AlertTriangle },
];
const MAP_HEIGHT = 460;

// Urutan daftar: perlu perhatian → di jalan → di toko → belum berangkat
const RANK = { late: 0, returning: 0, road: 1, stop: 2, waiting: 3 };

export function TruckRow({ n, selected, onSelect, onOpen }) {
  const st = truckState(n);
  const stop = currentStop(n) || (n.stops || []).find((s) => s.status === "cancelled");
  const fm = FM_STATUS[n.fmStatus];
  const dir = DIRECTION[n.direction];
  const alert = st.key === "late" || st.key === "returning" || n.position?.stale;
  return (
    <div role="button" tabIndex={0} onClick={() => onSelect(n.id)} onKeyDown={(e) => e.key === "Enter" && onSelect(n.id)}
      className="w-full rounded-xl p-3 text-left flex flex-col gap-1.5 cursor-pointer transition-all hover:shadow-sm"
      style={{ border: `1px solid ${selected ? st.color : alert ? "#fecaca" : "#e2e8f0"}`, background: selected ? "#f8fafc" : alert ? "#fffafa" : "white",
        boxShadow: selected ? `0 0 0 3px ${st.color}22` : undefined }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: st.color }} />
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0" style={{ background: dir?.bg, color: dir?.color }}>{dir?.arrow} {dir?.label}</span>
          <span className="text-sm font-semibold truncate" style={{ color: "#1e293b" }}>{n.sjNo}</span>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onOpen(n.id); }} className="inline-flex items-center gap-0.5 text-[11px] font-semibold shrink-0" style={{ color: "#2563eb" }}>
          Detail <ChevronRight size={13} />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs" style={{ color: "#64748b" }}>
        <span className="flex items-center gap-1 min-w-0">
          <MapPin size={11} className="shrink-0" />
          <span className="truncate">{n.status === "Returning" ? `Back to ${n.target?.name || "origin"}` : stop?.destination?.name || "—"}</span>
        </span>
        {n.driver
          ? <span className="whitespace-nowrap">{n.driver.username} · {n.vehicle?.type || ""}</span>
          : <span className="whitespace-nowrap font-semibold" style={{ color: "#7c3aed" }}>Needs a driver</span>}
      </div>
      <div className="flex items-center gap-2">
        <div className="flex gap-0.5 flex-1">
          {STEPS.map((s) => <div key={s.no} className="h-1.5 flex-1 rounded-full" style={{ background: s.no <= n.trackingStep ? st.color : "#e2e8f0" }} />)}
        </div>
        <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: fm ? fm.color : st.key === "late" ? "#dc2626" : "#64748b" }}>
          {fm ? fm.short : n.status === "Returning" ? "RETURNING" : `${n.trackingStep}/${LAST_STEP} ${STEPS[n.trackingStep - 1]?.short}`}
          {stop?.eta && n.status !== "Returning" ? ` · ETA ${fmtDayShort(stop.eta)}` : ""}
        </span>
      </div>
      <p className="text-[11px]" style={{ color: n.position?.stale ? "#dc2626" : "#94a3b8" }}>{positionText(n)}</p>
    </div>
  );
}

export default function OrderTrackingCard({ leadtimes = [], periodPrefix = "" }) {
  const navigate = useNavigate();
  const { notes, locations, loading } = useLiveMap();
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [allPlaces, setAllPlaces] = useState(false);

  const sorted = useMemo(() => [...notes].sort((a, b) => RANK[truckState(a).key] - RANK[truckState(b).key]
    || Number(!!b.position?.stale) - Number(!!a.position?.stale)
    || (currentStop(a)?.eta || "").localeCompare(currentStop(b)?.eta || "")), [notes]);
  const count = Object.fromEntries(LIVE_FILTERS.map((f) => [f.key, notes.filter(f.test).length]));
  const test = LIVE_FILTERS.find((f) => f.key === filter)?.test || (() => true);
  const shown = sorted.filter(test);
  const fmPending = notes.filter((n) => n.fmStatus === "requested").length;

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
        {/* Kiri: Live Map */}
        <div className="col-span-3 flex flex-col gap-2">
          <div className="relative">
            <LiveMap notes={shown} locations={locations} selectedId={selectedId} onSelect={setSelectedId} onOpen={openSJ}
              height={MAP_HEIGHT} showAllPlaces={allPlaces} />
            <div className="absolute top-3 left-14 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none">
              <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto rounded-xl bg-white/95 p-1.5" style={{ boxShadow: "0 1px 4px rgba(15,23,42,.18)" }}>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-1 rounded-lg" style={{ background: "#fee2e2", color: "#dc2626" }}>
                  <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#dc2626" }} /> LIVE
                </span>
                {LIVE_FILTERS.map((f) => (
                  <button key={f.key} onClick={() => { setFilter(f.key); setSelectedId(null); }} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg"
                    style={filter === f.key ? { background: "#2563eb", color: "white" } : { background: "#f1f5f9", color: "#475569" }}>
                    {f.label} <span style={{ opacity: 0.75 }}>{loading ? "" : count[f.key]}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => setAllPlaces((v) => !v)} className="pointer-events-auto inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-2 rounded-xl"
                style={{ background: allPlaces ? "#0f172a" : "rgba(255,255,255,.95)", color: allPlaces ? "white" : "#475569", boxShadow: "0 1px 4px rgba(15,23,42,.18)" }}>
                <Store size={13} /> All stores
              </button>
            </div>
          </div>
          <LiveLegend />
        </div>

        {/* Kanan: status leadtime + daftar truk */}
        <div className="col-span-2 flex flex-col gap-4" style={{ height: MAP_HEIGHT + 26 }}>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>{periodText(periodPrefix)}</span>
              <button onClick={openLeadtime} className="text-[11px] font-semibold" style={{ color: "#2563eb" }}>Open Leadtime →</button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {LT_STATUS.map(({ status, color, bg, icon }) => {
                const Icon = icon;
                return (
                  <button key={status} onClick={openLeadtime} className="rounded-xl p-3 flex flex-col gap-0.5 text-left" style={{ background: bg }}>
                    <Icon size={15} style={{ color }} />
                    <span className="text-2xl font-bold leading-none mt-1" style={{ color }}>{leadtimes.filter((r) => r.status === status).length}</span>
                    <span className="text-xs font-semibold" style={{ color }}>{status}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>
              Trucks · {LIVE_FILTERS.find((f) => f.key === filter)?.label}
            </span>
            <span className="text-[11px]" style={{ color: "#94a3b8" }}>{loading ? "" : `${shown.length} surat jalan`}</span>
          </div>
          <div className="relative flex-1 min-h-0">
            <div className="absolute inset-0 overflow-y-auto flex flex-col gap-2 pr-1">
              {loading && <p className="py-8 text-center text-xs" style={{ color: "#94a3b8" }}>Loading...</p>}
              {!loading && shown.length === 0 && (
                <div className="rounded-xl py-8 text-center text-xs" style={{ border: "1px dashed #e2e8f0", color: "#94a3b8" }}>Nothing here right now</div>
              )}
              {shown.map((n) => <TruckRow key={n.id} n={n} selected={n.id === selectedId} onSelect={setSelectedId} onOpen={openSJ} />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}