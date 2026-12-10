/**
 * PointPicker.jsx — pilih titik lokasi di peta (Master Table → Location).
 * Klik peta / geser pin → latitude & longitude terisi. Dipakai Live Map untuk menggambar gudang & toko.
 */
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const pin = L.divIcon({
  className: "", iconSize: [22, 22], iconAnchor: [11, 11],
  html: '<div style="width:22px;height:22px;border-radius:50%;background:#2563eb;border:3px solid white;box-shadow:0 1px 4px rgba(15,23,42,.4)"></div>',
});
const DEFAULT_CENTER = [-7.538842, 110.832566]; // Gudang PT Tiga Mutiara Prima, Mojosongo, Solo

export default function PointPicker({ lat, lng, onChange, height = 200 }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });

  useEffect(() => {
    const has = lat !== "" && lng !== "" && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng));
    const map = L.map(boxRef.current, { scrollWheelZoom: false }).setView(has ? [parseFloat(lat), parseFloat(lng)] : DEFAULT_CENTER, has ? 14 : 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap" }).addTo(map);
    map.on("click", (e) => cb.current(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6)));
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
    // peta dibuat sekali saat form dibuka; titik berikutnya diatur effect di bawah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pin mengikuti isi latitude / longitude
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const la = parseFloat(lat); const lo = parseFloat(lng);
    if (isNaN(la) || isNaN(lo)) { markerRef.current?.remove(); markerRef.current = null; return; }
    if (!markerRef.current) {
      markerRef.current = L.marker([la, lo], { icon: pin, draggable: true }).addTo(map)
        .on("dragend", (e) => { const p = e.target.getLatLng(); cb.current(p.lat.toFixed(6), p.lng.toFixed(6)); });
      map.setView([la, lo], Math.max(map.getZoom(), 14));
    } else markerRef.current.setLatLng([la, lo]);
  }, [lat, lng]);

  return <div ref={boxRef} className="w-full rounded-lg overflow-hidden relative" style={{ height, zIndex: 0, border: "1px solid #e2e8f0" }} />;
}