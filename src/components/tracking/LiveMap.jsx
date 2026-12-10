/**
 * LiveMap.jsx — peta posisi truk (Leaflet + OpenStreetMap, gratis tanpa API key).
 *
 * Data dari GET /api/tracking/live (useLiveMap di utils/liveMap.js): SJ aktif + posisi terakhir + jejak GPS.
 *   - Posisi truk dikirim HP driver tiap 10 menit selama On the Way / Returning.
 *   - Belum berangkat → di titik asal (abu-abu) · sedang di toko → di titik toko (hijau)
 *   - Lebih dari 25 menit tanpa kiriman → ditandai "lokasi terakhir … lalu" (bukan live)
 *   - Garis tebal = jejak yang sudah dilewati · garis putus-putus = sisa perjalanan ke tujuan (garis lurus, bukan rute jalan)
 *
 * Props: notes, locations (dari useLiveMap) · selectedId + onSelect(id) · onOpen(id) buka detail SJ · height
 */
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DIRECTION, POSITION_EVERY_MIN, currentStop, fmtDayShort } from "../../constants/tracking";
import { truckState, positionText } from "../../utils/liveMap";

// ── Ikon (divIcon = HTML biasa, tidak butuh file gambar)
const TRUCK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const truckIcon = (color, { selected, stale }) => L.divIcon({
  className: "",
  iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -16],
  html: `<div style="width:34px;height:34px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;
    border:3px ${stale ? "dashed" : "solid"} white;box-shadow:0 0 0 ${selected ? 4 : 1}px ${selected ? color + "66" : "rgba(15,23,42,.25)"};opacity:${stale ? 0.7 : 1}">${TRUCK_SVG}</div>`,
});
const placeIcon = (type, active) => {
  const big = type !== "customer";
  const size = big ? 26 : active ? 16 : 11;
  const bg = type === "factory" ? "#7c3aed" : type === "warehouse" ? "#0f172a" : active ? "#059669" : "white";
  const border = type === "customer" && !active ? "#64748b" : "white";
  const letter = type === "factory" ? "P" : type === "warehouse" ? "G" : "";
  return L.divIcon({
    className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:${big ? "7px" : "50%"};background:${bg};border:2px solid ${border};
      box-shadow:0 1px 3px rgba(15,23,42,.3);color:white;font:700 11px/1 system-ui;display:flex;align-items:center;justify-content:center">${letter}</div>`,
  });
};

const popupHtml = (n) => {
  const st = truckState(n);
  const dir = DIRECTION[n.direction];
  const stop = currentStop(n);
  const toward = n.status === "Returning" ? `Back to ${esc(n.target?.name)}` : stop ? `To ${esc(stop.destination?.name)} · ETA ${fmtDayShort(stop.eta)}` : "";
  return `<div style="font:12px/1.45 system-ui;min-width:200px">
    <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">
      <span style="font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;background:${dir?.bg};color:${dir?.color}">${dir?.arrow} ${dir?.label}</span>
      <strong style="font-size:13px;color:#0f172a">${esc(n.sjNo)}</strong></div>
    <div style="color:#475569">${esc(n.driver?.username || "No driver")} · ${esc([n.vehicle?.type, n.vehicle?.plate].filter(Boolean).join(" "))}</div>
    <div style="color:${st.color};font-weight:700;margin-top:4px">${esc(st.label)} · ${esc(n.stepLabel)}</div>
    ${toward ? `<div style="color:#334155">${toward}</div>` : ""}
    <div style="color:${n.position?.stale ? "#dc2626" : "#64748b"};margin-top:2px">${esc(positionText(n))}</div>
    <button data-open-sj="${n.id}" style="margin-top:8px;width:100%;padding:6px 8px;border-radius:8px;background:#2563eb;color:white;font-weight:600;border:0;cursor:pointer">Open detail</button>
  </div>`;
};

const HOME = [-7.538842, 110.832566]; // Gudang PT Tiga Mutiara Prima, Mojosongo, Solo

export default function LiveMap({ notes = [], locations = [], selectedId = null, onSelect, onOpen, height = 420, showAllPlaces = false }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const markersRef = useRef({});
  const fittedRef = useRef(false);
  const boundsRef = useRef([]);
  const redrawingRef = useRef(false); // popup tertutup karena gambar ulang ≠ ditutup user
  const cb = useRef({ onSelect, onOpen });
  useEffect(() => { cb.current = { onSelect, onOpen }; });

  // Buat peta sekali
  useEffect(() => {
    const map = L.map(boxRef.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(HOME, 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    map.on("focus", () => map.scrollWheelZoom.enable());   // zoom pakai scroll setelah peta diklik (tidak "nyangkut" saat scroll halaman)
    map.on("blur", () => map.scrollWheelZoom.disable());
    map.on("popupopen", (e) => {
      const btn = e.popup.getElement()?.querySelector("[data-open-sj]");
      if (btn) btn.onclick = () => cb.current.onOpen?.(Number(btn.dataset.openSj));
    });
    map.on("popupclose", () => { if (!redrawingRef.current) cb.current.onSelect?.(null); });
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(boxRef.current);
    return () => { ro.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  // Gambar ulang marker & garis setiap data / filter berubah
  useEffect(() => {
    const map = mapRef.current; const layer = layerRef.current;
    if (!map || !layer) return;
    redrawingRef.current = true;
    layer.clearLayers();
    redrawingRef.current = false;
    markersRef.current = {};
    const bounds = [];

    // Lokasi: gudang & pabrik selalu, toko hanya yang jadi tujuan SJ (kecuali showAllPlaces)
    const activeIds = new Set(notes.flatMap((n) => [n.origin?.id, ...n.stops.filter((s) => s.status !== "done" && s.status !== "cancelled").map((s) => s.destination?.id)]));
    for (const l of locations) {
      const active = activeIds.has(l.id);
      if (l.type === "customer" && !active && !showAllPlaces) continue;
      L.marker([Number(l.latitude), Number(l.longitude)], { icon: placeIcon(l.type, active), zIndexOffset: l.type === "customer" ? 0 : 200 })
        .bindTooltip(`<strong>${esc(l.name)}</strong>${l.city ? `<br/>${esc(l.city)}` : ""}`, { direction: "top", offset: [0, -8] })
        .addTo(layer);
    }

    for (const n of notes) {
      if (!n.position) continue;
      const st = truckState(n);
      const pos = [n.position.lat, n.position.lng];
      // jejak yang sudah dilewati
      if (n.trail?.length > 1) L.polyline(n.trail, { color: st.color, weight: 3, opacity: 0.75 }).addTo(layer);
      // sisa perjalanan: posisi → tujuan sekarang → tujuan berikutnya (multi-drop)
      const rest = n.status === "Returning"
        ? [n.target]
        : n.stops.filter((s) => s.status === "pending" || s.status === "arrived").map((s) => s.destination);
      const path = [pos, ...rest.filter((p) => p?.lat != null).map((p) => [p.lat, p.lng])];
      if (path.length > 1 && n.position.source !== "stop") L.polyline(path, { color: st.color, weight: 2, opacity: 0.6, dashArray: "6 6" }).addTo(layer);
      const m = L.marker(pos, { icon: truckIcon(st.color, { selected: n.id === selectedId, stale: n.position.stale }), zIndexOffset: 1000 })
        .bindPopup(popupHtml(n), { closeButton: true, autoPanPaddingTopLeft: [20, 80], autoPanPaddingBottomRight: [20, 20] })
        .on("click", () => cb.current.onSelect?.(n.id))
        .addTo(layer);
      markersRef.current[n.id] = m;
      bounds.push(pos, ...path.slice(1));
    }

    boundsRef.current = bounds;
    // Pertama kali: zoom supaya semua truk & tujuannya terlihat
    if (!fittedRef.current && bounds.length) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
      fittedRef.current = true;
    }
    // data refresh tiap 30 detik: popup truk yang sedang dipilih tetap terbuka
    if (selectedId && markersRef.current[selectedId]) markersRef.current[selectedId].openPopup();
  }, [notes, locations, selectedId, showAllPlaces]);

  // Truk dipilih dari daftar → terbang ke truk & buka popup
  useEffect(() => {
    const m = markersRef.current[selectedId];
    if (!m || !mapRef.current) return;
    mapRef.current.flyTo(m.getLatLng(), Math.max(mapRef.current.getZoom(), 12), { duration: 0.6 });
  }, [selectedId]);

  const btn = "text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-white";
  const btnStyle = { color: "#334155", boxShadow: "0 1px 4px rgba(15,23,42,.25)" };
  return (
    <div className="relative" style={{ height }}>
      <div ref={boxRef} className="w-full h-full rounded-xl overflow-hidden" style={{ background: "#e2e8f0", zIndex: 0 }} />
      <div className="absolute bottom-6 left-3 z-10 flex gap-1.5">
        <button type="button" className={btn} style={btnStyle}
          onClick={() => boundsRef.current.length && mapRef.current?.fitBounds(boundsRef.current, { padding: [40, 40], maxZoom: 13 })}>All trucks</button>
        <button type="button" className={btn} style={btnStyle} onClick={() => mapRef.current?.setView(HOME, 11)}>Warehouse area</button>
      </div>
    </div>
  );
}

// Keterangan warna kecil di bawah peta
export function LiveLegend() {
  const items = [["#2563eb", "On the way"], ["#dc2626", "Late / delayed"], ["#db2777", "Returning"], ["#059669", "At destination"], ["#94a3b8", "Not departed"]];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]" style={{ color: "#64748b" }}>
      {items.map(([c, t]) => <span key={t} className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />{t}</span>)}
      <span>· driver's phone sends GPS every {POSITION_EVERY_MIN} min</span>
    </div>
  );
}