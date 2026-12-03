/**
 * FormShipment.jsx
 * Buat pengiriman baru di Order Tracking (khusus admin).
 *   Inbound  : Factory → Warehouse, pilih channel. Stok bertambah saat driver Check Out.
 *   Outbound : Warehouse → Customer. Pilih channel dulu, lalu cari customer-nya (MT & GT bisa puluhan toko).
 *              Qty dibatasi stok bebas di gudang,
 *              stok dikurangi FEFO saat driver memuat barang.
 */
import { useEffect, useState } from "react";
import { X, AlertCircle, Package } from "lucide-react";
import SearchableDropdown from "../components/SearchableDropdown";
import { DIRECTIONS, DIRECTION, fullAddress } from "../constants/tracking";
import { CHANNELS } from "../constants/accounts";
import { getLocations, getDrivers, getStockInfo } from "../services/trackingService";
import { ambilSemuaProducts } from "../services/productService";

const pad = (n) => String(n).padStart(2, "0");
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const EMPTY = { direction: "outbound", productId: "", qtyOrder: "", originId: "", destinationId: "", driverId: "", eta: "", account: "", notes: "" };

const ic = (err) => ({
  border: `1px solid ${err ? "#ef4444" : "#e2e8f0"}`, borderRadius: 8, padding: "8px 12px",
  fontSize: 14, color: "#1e293b", width: "100%", outline: "none", background: "white",
});
const ls = { fontSize: 12, fontWeight: 600, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" };
const Err = ({ msg }) => msg ? (
  <span className="flex items-center gap-1 mt-1 text-xs" style={{ color: "#ef4444" }}><AlertCircle size={11} />{msg}</span>
) : null;
const Req = () => <span style={{ color: "#ef4444" }}>*</span>;

export default function FormShipment({ isOpen, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [locations, setLocations] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [products, setProducts] = useState([]);
  const [stock, setStock] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setForm(EMPTY);
    setErrors({});
    setStock(null);
    getLocations().then((r) => r.success && setLocations(r.data));
    getDrivers().then((r) => r.success && setDrivers(r.data));
    ambilSemuaProducts().then((r) => r.success && setProducts(r.data));
  }, [isOpen]);

  // Gudang cuma satu? langsung terpilih
  const dir = DIRECTION[form.direction];
  const origins = locations.filter((l) => l.type === dir.origin);
  // Outbound: customer difilter sesuai channel yang dipilih (MT & GT bisa puluhan toko)
  const destinations = locations.filter((l) => l.type === dir.destination && (form.direction !== "outbound" || l.account === form.account));
  useEffect(() => {
    setForm((f) => ({
      ...f,
      originId: f.originId || (origins.length === 1 ? String(origins[0].id) : ""),
      destinationId: f.destinationId || (destinations.length === 1 ? String(destinations[0].id) : ""),
    }));
  }, [form.direction, locations.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stok gudang produk terpilih (untuk outbound)
  useEffect(() => {
    if (!form.productId) { setStock(null); return; }
    getStockInfo(form.productId).then((r) => setStock(r.success ? r.data : null));
  }, [form.productId]);

  const set = (name, value) => {
    setForm((f) => {
      const next = { ...f, [name]: value };
      if (name === "direction") { next.originId = ""; next.destinationId = ""; next.account = ""; }
      if (name === "account" && f.direction === "outbound") next.destinationId = ""; // ganti channel → pilih customer ulang
      return next;
    });
    setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const destination = locations.find((l) => l.id === parseInt(form.destinationId));
  const origin = locations.find((l) => l.id === parseInt(form.originId));
  const qty = parseInt(form.qtyOrder);
  const overStock = form.direction === "outbound" && stock && !isNaN(qty) && qty > stock.free;

  const check = () => {
    const e = {};
    if (!form.productId) e.productId = "Choose a product";
    if (isNaN(qty) || qty < 1) e.qtyOrder = "At least 1 carton";
    else if (overStock) e.qtyOrder = `Only ${stock.free} cartons free in the warehouse`;
    if (!form.originId) e.originId = "Choose the origin";
    if (!form.destinationId) e.destinationId = "Choose the destination";
    if (!form.account) e.account = "Choose the channel";
    if (!form.driverId) e.driverId = "Choose a driver";
    if (!form.eta) e.eta = "ETA is required";
    else if (form.eta < isoDay(new Date())) e.eta = "ETA can't be in the past";
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const res = await onSubmit({
      ...form,
      productId: parseInt(form.productId), qtyOrder: qty,
      originId: parseInt(form.originId), destinationId: parseInt(form.destinationId), driverId: parseInt(form.driverId),
    });
    setSaving(false);
    if (res && !res.success && res.errors) setErrors(res.errors);
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto" style={{ border: "1px solid #e2e8f0" }}>
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 bg-white z-10" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <span className="text-sm font-bold" style={{ color: "#1e293b" }}>New Shipment</span>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={18} /></button>
        </div>

        <form onSubmit={submit} className="p-6 flex flex-col gap-4">
          {/* Arah */}
          <div className="grid grid-cols-2 gap-2">
            {DIRECTIONS.map((d) => (
              <button type="button" key={d.key} onClick={() => set("direction", d.key)}
                className="rounded-lg p-3 text-left"
                style={form.direction === d.key
                  ? { border: `2px solid ${d.color}`, background: d.bg }
                  : { border: "2px solid #e2e8f0", background: "white" }}>
                <span className="text-sm font-bold" style={{ color: form.direction === d.key ? d.color : "#475569" }}>{d.arrow} {d.label}</span>
                <span className="block text-xs mt-0.5" style={{ color: "#64748b" }}>{d.hint}</span>
              </button>
            ))}
          </div>

          <div>
            <label style={ls}>Product <Req /></label>
            <SearchableDropdown
              options={products.map((p) => ({ value: p.id, label: p.name }))}
              value={form.productId}
              onChange={(v) => set("productId", v)}
              placeholder="Search product"
              hasError={!!errors.productId}
            />
            <Err msg={errors.productId} />
          </div>

          <div>
            <label style={ls}>Qty (cartons) <Req /></label>
            <input type="number" min="1" value={form.qtyOrder} onChange={(e) => set("qtyOrder", e.target.value)} placeholder="0" style={ic(errors.qtyOrder || overStock)} />
            {stock && (
              <div className="flex items-center gap-1.5 mt-1 text-xs" style={{ color: overStock ? "#ef4444" : "#64748b" }}>
                <Package size={12} />
                Warehouse stock: <strong>{stock.available}</strong>
                {stock.reserved > 0 && <> · {stock.reserved} booked by other outbound</>}
                {form.direction === "outbound" && <> · <strong>{stock.free} free</strong></>}
              </div>
            )}
            <Err msg={errors.qtyOrder} />
          </div>

          {/* Channel dulu → daftar customer menyesuaikan */}
          <div>
            <label style={ls}>Channel <Req /></label>
            <div className="grid grid-cols-4 gap-1.5">
              {CHANNELS.map((c) => (
                <button type="button" key={c.key} onClick={() => set("account", c.key)}
                  className="text-xs font-semibold px-2 py-2 rounded-lg"
                  style={form.account === c.key
                    ? { background: "#2563eb", color: "white", border: "1px solid #2563eb" }
                    : { background: "white", color: "#475569", border: `1px solid ${errors.account ? "#ef4444" : "#e2e8f0"}` }}>
                  {c.label}
                  {form.direction === "outbound" && (
                    <span className="block text-[10px] font-medium opacity-75">
                      {locations.filter((l) => l.type === "customer" && l.account === c.key).length} customers
                    </span>
                  )}
                </button>
              ))}
            </div>
            <Err msg={errors.account} />
          </div>

          {/* Outbound: kolom customer dibuat lebar penuh supaya nama toko + kota terbaca */}
          <div className={`grid gap-3 ${form.direction === "outbound" ? "grid-cols-1" : "grid-cols-2"}`}>
            <div>
              <label style={ls}>From ({dir.origin === "factory" ? "Factory" : "Warehouse"}) <Req /></label>
              <select value={form.originId} onChange={(e) => set("originId", e.target.value)} style={{ ...ic(errors.originId), appearance: "none" }}>
                <option value="">Choose</option>
                {origins.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <Err msg={errors.originId} />
            </div>
            <div>
              <label style={ls}>To ({dir.destination === "warehouse" ? "Warehouse" : "Customer"}) <Req /></label>
              {form.direction === "outbound" ? (
                <SearchableDropdown
                  options={destinations.map((l) => ({ value: l.id, label: `${l.name} · ${l.city || "—"}` }))}
                  value={form.destinationId}
                  onChange={(v) => set("destinationId", v)}
                  placeholder={form.account ? `Search ${destinations.length} customers` : "Choose channel first"}
                  disabled={!form.account}
                  hasError={!!errors.destinationId}
                />
              ) : (
                <select value={form.destinationId} onChange={(e) => set("destinationId", e.target.value)} style={{ ...ic(errors.destinationId), appearance: "none" }}>
                  <option value="">Choose</option>
                  {destinations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
              <Err msg={errors.destinationId} />
            </div>
          </div>
          {(origin || destination) && (
            <div className="rounded-lg p-3 text-xs flex flex-col gap-1" style={{ background: "#f8fafc", color: "#64748b" }}>
              {origin && <span><strong style={{ color: "#475569" }}>From:</strong> {fullAddress(origin)}</span>}
              {destination && <span><strong style={{ color: "#475569" }}>To:</strong> {fullAddress(destination)}{destination.pic ? ` · ${destination.pic}` : ""}{destination.phone ? ` · ${destination.phone}` : ""}</span>}
            </div>
          )}
          {locations.length > 0 && (origins.length === 0 || (form.direction !== "outbound" && destinations.length === 0) || (form.direction === "outbound" && form.account && destinations.length === 0)) && (
            <span className="text-xs" style={{ color: "#d97706" }}>No matching location yet — add it in Master Table → Locations.</span>
          )}

          <div>
            <label style={ls}>ETA <Req /></label>
            <input type="date" min={isoDay(new Date())} value={form.eta} onChange={(e) => set("eta", e.target.value)} style={ic(errors.eta)} />
            <Err msg={errors.eta} />
          </div>

          <div>
            <label style={ls}>Driver <Req /></label>
            <select value={form.driverId} onChange={(e) => set("driverId", e.target.value)} style={{ ...ic(errors.driverId), appearance: "none" }}>
              <option value="">Choose driver</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.username}</option>)}
            </select>
            {drivers.length === 0 && <span className="text-xs" style={{ color: "#94a3b8" }}>No driver accounts yet — add one in User.</span>}
            <Err msg={errors.driverId} />
          </div>

          <div>
            <label style={ls}>Notes</label>
            <textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} maxLength={500}
              placeholder="e.g. PO number, unloading instructions" style={{ ...ic(false), resize: "vertical" }} />
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 rounded-lg text-sm font-semibold"
              style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ background: "#2563eb" }}>{saving ? "Saving..." : "Create & Assign"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}