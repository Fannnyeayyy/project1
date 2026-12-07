/**
 * FormVehicle.jsx — tambah / edit truk di Master Table → Armada.
 * Pilih jenis truk → kapasitas otomatis terisi default jenisnya (bisa diubah kalau baknya beda).
 */
import { useEffect, useState } from "react";
import { X, AlertCircle } from "lucide-react";
import { VEHICLE_TYPES } from "../constants/tracking";

const EMPTY = { plate: "", type: "", capacity: "", notes: "" };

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
  if (!f.plate.trim()) e.plate = "Plate number is required";
  if (!f.type) e.type = "Choose a truck type";
  const c = parseInt(f.capacity);
  if (isNaN(c) || c < 1 || c > 5000) e.capacity = "Capacity must be 1–5,000 cartons";
  return e;
};

export default function FormVehicle({ isOpen, onClose, onSubmit, editData }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setErrors({});
    setForm(editData ? { plate: editData.plate, type: editData.type, capacity: String(editData.capacity), notes: editData.notes || "" } : EMPTY);
  }, [editData, isOpen]);

  const set = (name, value) => {
    setForm((p) => ({
      ...p, [name]: value,
      // ganti jenis → kapasitas ikut default jenis itu
      ...(name === "type" && VEHICLE_TYPES[value] ? { capacity: String(VEHICLE_TYPES[value].capacity) } : {}),
    }));
    setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = check(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    await onSubmit({ ...form, plate: form.plate.trim().toUpperCase(), capacity: parseInt(form.capacity) }, editData?.id);
    setLoading(false);
  };

  if (!isOpen) return null;
  const t = VEHICLE_TYPES[form.type];
  const busy = editData?.busy;
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" style={{ border: "1px solid #e2e8f0" }}>
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 bg-white" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <span className="text-sm font-bold" style={{ color: "#1e293b" }}>{editData ? "Edit Truck" : "Add Truck"}</span>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {busy && (
            <p className="text-xs rounded-lg p-3" style={{ background: "#fffbeb", color: "#92400e" }}>
              On a trip with <strong>{busy.sjNo}</strong> ({busy.load} cartons) — the plate can't change and capacity can't go below {busy.load}.
            </p>
          )}
          <div>
            <label style={ls}>Plate number <Req /></label>
            <input value={form.plate} onChange={(e) => set("plate", e.target.value.toUpperCase())} placeholder="e.g. AD 8123 KA"
              style={ic(errors.plate)} maxLength={15} disabled={!!busy} />
            <Err msg={errors.plate} />
          </div>

          <div>
            <label style={ls}>Truck type <Req /></label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(VEHICLE_TYPES).map(([key, v]) => (
                <button type="button" key={key} onClick={() => set("type", key)} className="rounded-lg px-3 py-2 text-left"
                  style={form.type === key ? { background: v.bg, border: `1.5px solid ${v.color}` } : { background: "white", border: "1px solid #e2e8f0" }}>
                  <span className="text-sm font-bold" style={{ color: form.type === key ? v.color : "#1e293b" }}>{key}</span>
                  <span className="block text-[11px]" style={{ color: "#64748b" }}>{v.capacity.toLocaleString("id-ID")} ctn · {v.use}</span>
                </button>
              ))}
            </div>
            <Err msg={errors.type} />
          </div>

          <div>
            <label style={ls}>Capacity (cartons) <Req /></label>
            <input type="number" min={1} max={5000} value={form.capacity} onChange={(e) => set("capacity", e.target.value)} style={ic(errors.capacity)} />
            {t && (
              <span className="block text-[11px] mt-1" style={{ color: "#94a3b8" }}>
                Default {form.type}: {t.capacity.toLocaleString("id-ID")} cartons ({t.size}). Change it if this truck's box is a different size.
              </span>
            )}
            <Err msg={errors.capacity} />
          </div>

          <div>
            <label style={ls}>Notes</label>
            <input value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. rental, high box" style={ic(false)} maxLength={200} />
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#2563eb" }}>
              {loading ? "Saving..." : editData ? "Save" : "Add Truck"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
