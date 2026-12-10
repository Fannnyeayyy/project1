/**
 * liveMap.js — data & aturan tampilan Live Map (dipakai Dashboard dan tab Live Map di Order Tracking).
 *   useLiveMap   : ambil GET /api/tracking/live, refresh tiap 30 detik
 *   truckState   : warna & label truk (telat, returning, di jalan, di toko, belum berangkat)
 *   LIVE_FILTERS : filter peta & daftar truk
 *   positionText : "Updated 8 min ago" / "Last location 3 h ago — not live" / "At Gudang …"
 */
import { useEffect, useState } from "react";
import { currentStop } from "../constants/tracking";
import { getLiveMap } from "../services/trackingService";

// ── Warna truk menurut keadaan
export const truckState = (n) => {
  if (n.status === "Returning") return { key: "returning", label: "Returning", color: "#db2777" };
  if (n.late || n.status === "Delayed") return { key: "late", label: n.late ? "Past ETA" : "Delayed", color: "#dc2626" };
  if (n.position?.source === "stop") return { key: "stop", label: "At destination", color: "#059669" };
  if (n.moving) return { key: "road", label: "On the way", color: "#2563eb" };
  return { key: "waiting", label: n.driver ? "Not departed" : "Needs a driver", color: "#94a3b8" };
};
export const LIVE_FILTERS = [
  { key: "all", label: "All", test: () => true },
  { key: "road", label: "On the road", test: (n) => n.moving },
  { key: "attention", label: "Need attention", test: (n) => ["late", "returning"].includes(truckState(n).key) || n.position?.stale },
  { key: "waiting", label: "Not started", test: (n) => n.trackingStep === 1 },
];
export const agoText = (min) => (min == null ? "" : min < 1 ? "just now" : min < 60 ? `${min} min ago` : min < 1440 ? `${Math.floor(min / 60)} h ${min % 60} min ago` : `${Math.floor(min / 1440)} d ago`);
export const positionText = (n) => {
  const p = n.position;
  if (!p) return "No location yet";
  if (p.source === "origin") return `At ${n.origin?.name || "origin"}`;
  if (p.source === "stop") return `At ${currentStop(n)?.destination?.name || "destination"}`;
  if (p.source === "estimate") return "Waiting for the driver's first GPS update";
  return p.stale ? `Last location ${agoText(p.ageMin)} — not live` : `Updated ${agoText(p.ageMin)}`;
};

// ── Data: refresh tiap 30 detik (berhenti saat tab tidak terlihat)
export function useLiveMap(everyMs = 30000) {
  const [data, setData] = useState({ notes: [], locations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await getLiveMap();
      if (!alive) return;
      if (r.success) { setData(r.data); setError(""); } else setError(r.message);
      setLoading(false);
    };
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, everyMs);
    return () => { alive = false; clearInterval(t); };
  }, [everyMs]);
  return { ...data, loading, error };
}

