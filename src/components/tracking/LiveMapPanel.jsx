/**
 * LiveMapPanel.jsx — tab "Live Map" di halaman Order Tracking: peta besar + daftar truk aktif.
 * Klik truk di daftar → peta terbang ke truk itu · "Detail" / tombol di popup → panel detail SJ.
 */
import { useMemo, useState } from "react";
import { Store, Radio } from "lucide-react";
import LiveMap, { LiveLegend } from "./LiveMap";
import { useLiveMap, LIVE_FILTERS, truckState } from "../../utils/liveMap";
import { TruckRow } from "../dashboard/OrderTrackingCard";
import { currentStop, POSITION_EVERY_MIN, STALE_AFTER_MIN } from "../../constants/tracking";

const RANK = { late: 0, returning: 0, road: 1, stop: 2, waiting: 3 };

export default function LiveMapPanel({ onOpen }) {
  const { notes, locations, loading, error } = useLiveMap();
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [allPlaces, setAllPlaces] = useState(false);

  const sorted = useMemo(() => [...notes].sort((a, b) => RANK[truckState(a).key] - RANK[truckState(b).key]
    || (currentStop(a)?.eta || "").localeCompare(currentStop(b)?.eta || "")), [notes]);
  const count = Object.fromEntries(LIVE_FILTERS.map((f) => [f.key, notes.filter(f.test).length]));
  const shown = sorted.filter(LIVE_FILTERS.find((f) => f.key === filter)?.test || (() => true));

  return (
    <div className="bg-white rounded-xl flex flex-col" style={{ border: "1px solid #e2e8f0" }}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div>
          <span className="text-sm font-bold flex items-center gap-2" style={{ color: "#1e293b" }}>
            <Radio size={15} style={{ color: "#dc2626" }} className="animate-pulse" /> Live Map
          </span>
          <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>
            The driver's phone sends its GPS every {POSITION_EVERY_MIN} min while on the road · no update for {STALE_AFTER_MIN}+ min = last known location · map refreshes every 30 s
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {LIVE_FILTERS.map((f) => (
            <button key={f.key} onClick={() => { setFilter(f.key); setSelectedId(null); }} className="text-xs font-semibold px-3 py-1.5 rounded-lg"
              style={filter === f.key ? { background: "#2563eb", color: "white" } : { background: "#f1f5f9", color: "#475569" }}>
              {f.label} <span style={{ opacity: 0.75 }}>{loading ? "" : count[f.key]}</span>
            </button>
          ))}
          <button onClick={() => setAllPlaces((v) => !v)} className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
            style={allPlaces ? { background: "#0f172a", color: "white" } : { background: "#f1f5f9", color: "#475569" }}>
            <Store size={13} /> All stores
          </button>
        </div>
      </div>
      {error && <p className="px-6 pt-3 text-xs" style={{ color: "#dc2626" }}>{error}</p>}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 flex flex-col gap-2">
          <LiveMap notes={shown} locations={locations} selectedId={selectedId} onSelect={setSelectedId} onOpen={onOpen} height={600} showAllPlaces={allPlaces} />
          <LiveLegend />
        </div>
        <div className="relative min-h-[300px] lg:h-[626px]">
          <div className="lg:absolute inset-0 overflow-y-auto flex flex-col gap-2 pr-1">
            {loading && <p className="py-8 text-center text-xs" style={{ color: "#94a3b8" }}>Loading...</p>}
            {!loading && shown.length === 0 && (
              <div className="rounded-xl py-8 text-center text-xs" style={{ border: "1px dashed #e2e8f0", color: "#94a3b8" }}>No trucks here right now</div>
            )}
            {shown.map((n) => <TruckRow key={n.id} n={n} selected={n.id === selectedId} onSelect={setSelectedId} onOpen={onOpen} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
