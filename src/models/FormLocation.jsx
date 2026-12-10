/**
 * FormLocation.jsx
 * Tambah / edit lokasi untuk Order Tracking: Factory (pabrik), Warehouse (gudang distributor), Customer.
 * Customer wajib punya channel (Indomaret / Alfamart / Modern Trade / General Trade).
 * Titik peta (opsional): klik di peta → latitude & longitude — dipakai Live Map.
 */
import { useEffect, useState } from "react";
import { X, AlertCircle, MapPin } from "lucide-react";
import { LOCATION_TYPES } from "../constants/tracking";
import { CHANNELS } from "../constants/accounts";
import PointPicker from "../components/tracking/PointPicker";

const EMPTY = { name: "", type: "", account: "", address: "", city: "", pic: "", phone: "", latitude: "", longitude: "" };

const ic = (err) => ({
  border: `1px solid ${err ? "#ef4444" : "#e2e8f0"}`, borderRadius: 8, padding: "8px 12px",
  fontSize: 14, color: "#1e293b", width: "100%", outline: "none", background: "white",
});
const ls = { fontSize: 12, fontWeight: 600, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" };
const Err = ({ msg }) => msg ? (
  <span className="flex items-center gap-1 mt-1 text-xs" style={{ color: "#ef4444" }}><AlertCircle size={11} />{msg}</span>
) : null;
const Req = () => <span style={{ color: "#ef4444" }}>*</span>;

const check = (f) => {
  const e = {};
  if (!f.name.trim()) e.name = "Name is required";
  if (!f.type) e.type = "Choose a type";
  if (f.type === "customer" && !f.account) e.account = "Choose the customer's channel";
  if (!f.address.trim()) e.address = "Address is required";
  const la = String(f.latitude).trim(); const lo = String(f.longitude).trim();
  if (!la !== !lo) e.latitude = "Fill both latitude and longitude, or leave both empty";
  else if (la && (isNaN(parseFloat(la)) || Math.abs(parseFloat(la)) > 90 || isNaN(parseFloat(lo)) || Math.abs(parseFloat(lo)) > 180)) e.latitude = "Latitude −90…90 and longitude −180…180";
  return e;
};

export default function FormLocation({ isOpen, onClose, onSubmit, editData }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setErrors({});
    setForm(editData ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, editData[k] ?? ""])) : EMPTY);
  }, [editData, isOpen]);

  const set = (name, value) => {
    setForm((p) => ({ ...p, [name]: value, ...(name === "type" && value !== "customer" ? { account: "" } : {}) }));
    setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = check(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    await onSubmit(form, editData?.id);
    setLoading(false);
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" style={{ border: "1px solid #e2e8f0" }}>
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 bg-white" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <span className="text-sm font-bold" style={{ color: "#1e293b" }}>{editData ? "Edit Location" : "Add Location"}</span>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div>
            <label style={ls}>Name <Req /></label>
            <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Gudang PT Tiga Mutiara Prima" style={ic(errors.name)} maxLength={150} />
            <Err msg={errors.name} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label style={ls}>Type <Req /></label>
              <select value={form.type} onChange={(e) => set("type", e.target.value)} style={{ ...ic(errors.type), appearance: "none" }}>
                <option value="">Choose type</option>
                {LOCATION_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
              <Err msg={errors.type} />
            </div>
            <div>
              <label style={ls}>Channel {form.type === "customer" && <Req />}</label>
              <select value={form.account} onChange={(e) => set("account", e.target.value)} disabled={form.type !== "customer"}
                style={{ ...ic(errors.account), appearance: "none", opacity: form.type !== "customer" ? 0.4 : 1 }}>
                <option value="">{form.type === "customer" ? "Choose channel" : "Customers only"}</option>
                {CHANNELS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <Err msg={errors.account} />
            </div>
          </div>

          <div>
            <label style={ls}>Address <Req /></label>
            <textarea value={form.address} onChange={(e) => set("address", e.target.value)} rows={2} placeholder="Street, number, district"
              style={{ ...ic(errors.address), resize: "vertical" }} maxLength={500} />
            <Err msg={errors.address} />
          </div>

          <div>
            <label style={ls}>City</label>
            <input value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="e.g. Surakarta" style={ic(false)} maxLength={100} />
          </div>

          <div>
            <label style={ls}>Map point <span className="normal-case font-normal tracking-normal" style={{ color: "#94a3b8" }}>— click the map or drag the pin (used by Live Map)</span></label>
            <PointPicker lat={form.latitude} lng={form.longitude} onChange={(la, lo) => { set("latitude", la); set("longitude", lo); }} />
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 mt-2">
              <input value={form.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="Latitude, e.g. -7.5388" style={ic(errors.latitude)} />
              <input value={form.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="Longitude, e.g. 110.8326" style={ic(errors.latitude)} />
              <button type="button" onClick={() => { set("latitude", ""); set("longitude", ""); }} className="px-3 rounded-lg text-xs font-semibold"
                style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Clear</button>
            </div>
            <Err msg={errors.latitude} />
            {!form.latitude && <span className="flex items-center gap-1 mt-1 text-xs" style={{ color: "#94a3b8" }}><MapPin size={11} />Without a point this location won't appear on the Live Map</span>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label style={ls}>PIC</label>
              <input value={form.pic} onChange={(e) => set("pic", e.target.value)} placeholder="Contact person" style={ic(false)} maxLength={100} />
            </div>
            <div>
              <label style={ls}>Phone</label>
              <input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="08xx" style={ic(false)} maxLength={30} />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 rounded-lg text-sm font-semibold"
              style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ background: "#2563eb" }}>{loading ? "Saving..." : editData ? "Update" : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}