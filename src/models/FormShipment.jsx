/**
 * FormShipment.jsx — buat SURAT JALAN SELL OUT (khusus admin)
 *   1 SJ = 1 truk (dari Master Trucks) + 1 driver, berangkat dari gudang hari ini.
 *   Muatan total tidak boleh melebihi kapasitas truk yang dipilih; truk yang sedang jalan tidak bisa dipilih.
 *   Tujuan bisa lebih dari 1 (multi-drop), urut sesuai rute; tiap tujuan punya ETA sendiri dan banyak SKU.
 *   Qty tiap SKU dicek ke stok bebas gudang (stok − yang sudah dipesan SJ lain yang belum berangkat).
 * SJ Sell In TIDAK dibuat di sini: otomatis dari pesanan Leadtime (Detail → Leadtime, status On Process).
 */
import { useEffect, useMemo, useState } from "react";
import { X, AlertCircle, Plus, Trash2, Package, MapPin } from "lucide-react";
import SearchableDropdown from "../components/SearchableDropdown";
import { fullAddress, VEHICLE_TYPES, fillColor } from "../constants/tracking";
import { CHANNELS } from "../constants/accounts";
import { getLocations, getDrivers, getStockInfo, getVehicles } from "../services/trackingService";
import { ambilSemuaProducts } from "../services/productService";

const pad = (n) => String(n).padStart(2, "0");
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MAX_STOPS = 5;
const newItem = () => ({ key: Math.random().toString(36).slice(2), productId: "", qty: "" });
const newStop = () => ({ key: Math.random().toString(36).slice(2), account: "", destinationId: "", eta: isoDay(new Date()), items: [newItem()] });

const ic = (err) => ({
  border: `1px solid ${err ? "#ef4444" : "#e2e8f0"}`, borderRadius: 8, padding: "8px 12px",
  fontSize: 14, color: "#1e293b", width: "100%", outline: "none", background: "white",
});
const ls = { fontSize: 12, fontWeight: 600, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" };
const Req = () => <span style={{ color: "#ef4444" }}>*</span>;

export default function FormShipment({ isOpen, onClose, onSubmit }) {
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [vehicles, setVehicles] = useState([]);
  const [notes, setNotes] = useState("");
  const [stops, setStops] = useState([newStop()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locations, setLocations] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [products, setProducts] = useState([]);
  const [stock, setStock] = useState({}); // productId → { available, reserved, free }

  useEffect(() => {
    if (!isOpen) return;
    setDriverId(""); setVehicleId(""); setNotes(""); setStops([newStop()]); setError(""); setStock({});
    getLocations().then((r) => r.success && setLocations(r.data));
    getDrivers().then((r) => r.success && setDrivers(r.data));
    getVehicles().then((r) => r.success && setVehicles(r.data));
    ambilSemuaProducts().then((r) => r.success && setProducts(r.data));
  }, [isOpen]);

  // Stok bebas tiap SKU yang dipilih
  const pickedIds = useMemo(() => [...new Set(stops.flatMap((s) => s.items.map((i) => i.productId)).filter(Boolean))], [stops]);
  useEffect(() => {
    for (const id of pickedIds) {
      if (stock[id]) continue;
      getStockInfo(id).then((r) => r.success && setStock((st) => ({ ...st, [id]: r.data })));
    }
  }, [pickedIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Total per SKU di semua tujuan (dibandingkan dengan stok bebas)
  const totalPer = useMemo(() => {
    const t = {};
    for (const s of stops) for (const i of s.items) if (i.productId) t[i.productId] = (t[i.productId] || 0) + (parseInt(i.qty) || 0);
    return t;
  }, [stops]);
  const grand = Object.values(totalPer).reduce((a, v) => a + v, 0);
  const vehicle = vehicles.find((v) => String(v.id) === String(vehicleId));
  const cap = vehicle?.capacity || 0;
  const fill = cap ? Math.round((grand / cap) * 100) : 0;
  const productName = (id) => products.find((p) => String(p.id) === String(id))?.name || "SKU";

  const setStop = (key, patch) => { setStops((ss) => ss.map((s) => (s.key === key ? { ...s, ...patch } : s))); setError(""); };
  const setItem = (sKey, iKey, patch) => setStops((ss) => ss.map((s) => (s.key !== sKey ? s : { ...s, items: s.items.map((i) => (i.key === iKey ? { ...i, ...patch } : i)) })));

  const check = () => {
    if (!driverId) return "Choose a driver";
    if (!vehicle) return "Choose a truck";
    const today = isoDay(new Date());
    for (const [n, s] of stops.entries()) {
      const label = stops.length > 1 ? `Stop ${n + 1}: ` : "";
      if (!s.destinationId) return `${label}choose the customer`;
      if (!s.eta || s.eta < today) return `${label}ETA can't be in the past`;
      if (n > 0 && s.eta < stops[n - 1].eta) return `${label}ETA can't be earlier than the previous stop`;
      if (stops.slice(0, n).some((x) => x.destinationId === s.destinationId)) return `${label}customer already used in another stop`;
      const ids = s.items.map((i) => i.productId).filter(Boolean);
      if (!ids.length) return `${label}add at least 1 SKU`;
      if (new Set(ids).size !== ids.length) return `${label}the same SKU is listed twice`;
      for (const i of s.items) {
        if (!i.productId) return `${label}a SKU row is empty`;
        if (!(parseInt(i.qty) >= 1)) return `${label}qty of ${productName(i.productId)} must be at least 1`;
      }
    }
    for (const [id, q] of Object.entries(totalPer)) {
      if (stock[id] && q > stock[id].free) return `${productName(id)}: only ${stock[id].free} cartons free in the warehouse`;
    }
    if (grand > cap) return `${grand} cartons is more than ${vehicle.type} ${vehicle.plate} can carry (${cap}). Pick a bigger truck or split it into 2 surat jalan`;
    return "";
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const msg = check();
    if (msg) return setError(msg);
    setSaving(true);
    const res = await onSubmit({
      driverId: parseInt(driverId), vehicleId: parseInt(vehicleId), notes,
      stops: stops.map((s) => ({
        destinationId: parseInt(s.destinationId), eta: s.eta,
        items: s.items.map((i) => ({ productId: parseInt(i.productId), qty: parseInt(i.qty) })),
      })),
    });
    setSaving(false);
    if (res && !res.success) setError(res.message);
  };

  if (!isOpen) return null;
  const warehouse = locations.find((l) => l.type === "warehouse");

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[94vh] flex flex-col" style={{ border: "1px solid #e2e8f0" }}>
        <div className="flex items-center justify-between px-6 py-4 shrink-0" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <div>
            <span className="text-sm font-bold" style={{ color: "#1e293b" }}>New Sell Out Surat Jalan</span>
            <p className="text-xs" style={{ color: "#94a3b8" }}>1 truck · from {warehouse?.name || "warehouse"} · departs today</p>
          </div>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={18} /></button>
        </div>

        <form onSubmit={submit} className="p-6 flex flex-col gap-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label style={ls}>Driver <Req /></label>
              <select value={driverId} onChange={(e) => { setDriverId(e.target.value); setError(""); }} style={{ ...ic(false), appearance: "none" }}>
                <option value="">Choose driver</option>
                {/* 1 driver = 1 surat jalan: driver yang masih memegang SJ tidak bisa dipilih */}
                {drivers.map((d) => (
                  <option key={d.id} value={d.id} disabled={!!d.busy}>{d.username}{d.busy ? ` — busy (${d.busy.sjNo})` : ""}</option>
                ))}
              </select>
              {drivers.length > 0 && drivers.every((d) => d.busy) && (
                <p className="text-xs mt-1 font-semibold" style={{ color: "#dc2626" }}>All drivers are holding a surat jalan. Wait until one finishes.</p>
              )}
            </div>
            <div>
              <label style={ls}>Truck <Req /></label>
              {/* Dari Master Trucks. Truk yang sedang jalan tidak bisa dipilih (1 truk = 1 SJ) */}
              <select value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); setError(""); }} style={{ ...ic(false), appearance: "none" }}>
                <option value="">Choose truck</option>
                {Object.keys(VEHICLE_TYPES).map((type) => {
                  const list = vehicles.filter((v) => v.type === type);
                  return list.length ? (
                    <optgroup key={type} label={`${type} · usually ${VEHICLE_TYPES[type].use}`}>
                      {list.map((v) => (
                        <option key={v.id} value={v.id} disabled={!!v.busy}>
                          {v.plate} · {v.capacity.toLocaleString("id-ID")} ctn{v.busy ? ` — busy (${v.busy.sjNo})` : ""}
                        </option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
              </select>
              {vehicles.length === 0 && <p className="text-xs mt-1 font-semibold" style={{ color: "#dc2626" }}>No trucks yet — add them in Master Table → Trucks.</p>}
            </div>
          </div>

          {stops.map((s, n) => {
            const customers = locations.filter((l) => l.type === "customer" && l.account === s.account);
            const dest = locations.find((l) => String(l.id) === String(s.destinationId));
            return (
              <div key={s.key} className="rounded-xl p-4 flex flex-col gap-3" style={{ border: "1px solid #e2e8f0", background: "#fcfcfd" }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5" style={{ color: "#475569" }}>
                    <MapPin size={13} /> {stops.length > 1 ? `Stop ${n + 1}` : "Destination"}
                  </span>
                  {stops.length > 1 && (
                    <button type="button" onClick={() => setStops((ss) => ss.filter((x) => x.key !== s.key))} className="text-xs font-semibold flex items-center gap-1" style={{ color: "#ef4444" }}>
                      <Trash2 size={12} /> Remove stop
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CHANNELS.map((c) => (
                    <button type="button" key={c.key} onClick={() => setStop(s.key, { account: c.key, destinationId: "" })}
                      className="text-xs font-semibold px-2 py-1.5 rounded-lg"
                      style={s.account === c.key ? { background: "#2563eb", color: "white", border: "1px solid #2563eb" } : { background: "white", color: "#475569", border: "1px solid #e2e8f0" }}>
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <SearchableDropdown
                      options={customers.map((l) => ({ value: l.id, label: `${l.name} · ${l.city || "—"}` }))}
                      value={s.destinationId}
                      onChange={(v) => setStop(s.key, { destinationId: v })}
                      placeholder={s.account ? `Search ${customers.length} customers` : "Choose channel first"}
                      disabled={!s.account}
                    />
                  </div>
                  <input type="date" min={n > 0 ? stops[n - 1].eta : isoDay(new Date())} value={s.eta} onChange={(e) => setStop(s.key, { eta: e.target.value })} style={ic(false)} title="ETA" />
                </div>
                {dest && <p className="text-xs" style={{ color: "#64748b" }}>{fullAddress(dest)}{dest.pic ? ` · ${dest.pic}` : ""}{dest.phone ? ` · ${dest.phone}` : ""}</p>}

                {/* SKU di tujuan ini */}
                <div className="flex flex-col gap-2">
                  {s.items.map((i) => {
                    const st = i.productId ? stock[i.productId] : null;
                    const over = st && totalPer[i.productId] > st.free;
                    return (
                      <div key={i.key} className="flex items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <SearchableDropdown
                            options={products.map((p) => ({ value: p.id, label: p.name }))}
                            value={i.productId}
                            onChange={(v) => { setItem(s.key, i.key, { productId: v }); setError(""); }}
                            placeholder="Search SKU"
                          />
                          {st && (
                            <span className="flex items-center gap-1 text-[11px] mt-0.5" style={{ color: over ? "#ef4444" : "#64748b" }}>
                              <Package size={11} /> {st.free} free in warehouse{over ? ` — total in this SJ ${totalPer[i.productId]}` : ""}
                            </span>
                          )}
                        </div>
                        <input type="number" min="1" value={i.qty} onChange={(e) => { setItem(s.key, i.key, { qty: e.target.value }); setError(""); }}
                          placeholder="ctn" style={{ ...ic(over), width: 90 }} />
                        <button type="button" disabled={s.items.length === 1} onClick={() => setStop(s.key, { items: s.items.filter((x) => x.key !== i.key) })}
                          className="p-2 rounded-lg disabled:opacity-30" style={{ color: "#ef4444" }} title="Remove SKU"><Trash2 size={15} /></button>
                      </div>
                    );
                  })}
                  <button type="button" onClick={() => setStop(s.key, { items: [...s.items, newItem()] })}
                    className="self-start text-xs font-semibold flex items-center gap-1 px-2 py-1 rounded-lg" style={{ color: "#2563eb", background: "#eff6ff" }}>
                    <Plus size={12} /> Add SKU
                  </button>
                </div>
              </div>
            );
          })}

          {stops.length < MAX_STOPS && (
            <button type="button" onClick={() => setStops((ss) => [...ss, { ...newStop(), eta: ss[ss.length - 1].eta }])}
              className="w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5"
              style={{ border: "2px dashed #cbd5e1", color: "#475569" }}>
              <Plus size={14} /> Add another stop (multi-drop)
            </button>
          )}

          <div>
            <label style={ls}>Notes</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} placeholder="e.g. PO number, unloading instructions" style={{ ...ic(false), resize: "vertical" }} />
          </div>

          {/* Muatan vs kapasitas 1 truk */}
          <div className="rounded-lg p-3 text-sm flex flex-col gap-2" style={{ background: vehicle && grand > cap ? "#fef2f2" : "#f8fafc", color: "#475569" }}>
            <div className="flex justify-between">
              <span>{stops.length} {stops.length > 1 ? "stops" : "stop"} · {Object.keys(totalPer).length} SKU</span>
              <strong style={{ color: vehicle && grand > cap ? "#dc2626" : "#1e293b" }}>
                {vehicle ? `${grand} / ${cap.toLocaleString("id-ID")} cartons (${fill}%)` : `${grand} cartons · choose a truck`}
              </strong>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#e2e8f0" }}>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, fill)}%`, background: fillColor(fill) }} />
            </div>
            {vehicle && grand > cap && <span className="text-xs font-semibold" style={{ color: "#dc2626" }}>Over {vehicle.type} capacity — pick a bigger truck or split it into 2 surat jalan</span>}
          </div>

          {error && <span className="flex items-center gap-1 text-sm font-semibold" style={{ color: "#ef4444" }}><AlertCircle size={14} />{error}</span>}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#2563eb" }}>
              {saving ? "Saving..." : "Create Surat Jalan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}