import React, { useState, useEffect } from "react";
import { X, AlertCircle, Truck } from "lucide-react";
import SearchableDropdown from "../components/SearchableDropdown";
import { useFormValidation, v } from "../hooks/useFormValidation";
import { stepLabel, ETA_DAYS, CANCEL_AFTER_DAYS, addDaysIso, todayIso, fmtDay } from "../constants/tracking";
import { getVehicles } from "../services/trackingService";

// Admin hanya bisa On Process / Cancelled. Delivered & Delayed diisi otomatis dari surat jalan (driver),
// supaya stok tidak bisa masuk tanpa truk. Pesanan baru selalu On Process.
const STATUS_OPTIONS = ["On Process", "Cancelled"];
const FINISHED = ["Delivered", "Delivered - Short", "Delayed"];
const RULES = {
  brandId: v.positiveInt("Brand"),
  subBrandId: v.positiveInt("Sub Brand"),
  productId: v.positiveInt("Product"),
  qtyOrder: v.int("Qty Order", 1), // batas atas (truk terbesar yang terdaftar) dicek di bawah & di backend
  status: v.required("Status"),
  // Tgl keluar pabrik & ETA tidak diisi admin: pesanan hanya untuk hari ini, ETA = hari ini + 3 hari (diisi backend)
};

const ic = (err) => ({
  border: `1px solid ${err ? "#ef4444" : "#e2e8f0"}`,
  borderRadius: 8,
  padding: "8px 12px",
  fontSize: 14,
  color: "#1e293b",
  width: "100%",
  outline: "none",
  background: "white",
});
const ls = {
  fontSize: 12,
  fontWeight: 600,
  color: "#64748b",
  display: "block",
  marginBottom: 4,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
};
const Err = ({ msg }) =>
  msg ? (
    <span
      className="flex items-center gap-1 mt-1 text-xs"
      style={{ color: "#ef4444" }}
    >
      <AlertCircle size={11} />
      {msg}
    </span>
  ) : null;
const EMPTY = {
  brandId: "",
  subBrandId: "",
  productId: "",
  qtyOrder: "",
  eta: "",
  status: "",
  tanggalKeluarPabrik: "",
  notes: "",
};

function FormLeadtime({
  isOpen,
  onClose,
  onSubmit,
  onError = () => {},
  editData,
  brands = [],
  subBrands = [],
  products = [],
}) {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const { errors, validate, clearError } = useFormValidation(RULES);
  // 1 pesanan maksimal sebesar truk terbesar di Master Trucks (sama dengan aturan backend)
  const [maxCap, setMaxCap] = useState(0);
  const [qtyErr, setQtyErr] = useState("");
  useEffect(() => {
    if (isOpen) getVehicles().then((r) => r.success && setMaxCap(Math.max(0, ...r.data.map((x) => x.capacity))));
  }, [isOpen]);
  // SKU yang SJ-nya sudah diterima driver tidak boleh diubah dari sini (kecuali catatan)
  const lockedSJ = !!editData?.deliveryNote && editData.deliveryNote.trackingStep >= 2;
  const arrived = !!editData && FINISHED.includes(editData.status); // sudah tiba → stok sudah masuk, hanya catatan
  const locked = lockedSJ || arrived;

  useEffect(() => {
    setForm(
      editData
        ? {
            brandId: editData.brandId ?? "",
            subBrandId: editData.subBrandId ?? "",
            productId: editData.productId ?? "",
            qtyOrder: editData.qtyOrder ?? "",
            eta: editData.eta ?? "",
            status: editData.status ?? "On Process",
            tanggalKeluarPabrik: editData.tanggalKeluarPabrik ?? "",
            notes: editData.notes ?? "",
          }
        : { ...EMPTY, status: "On Process" },
    );
  }, [editData, isOpen]);

  const filteredSub = form.brandId
    ? subBrands.filter((sb) => sb.brandId === parseInt(form.brandId))
    : [];
  const filteredProd = form.subBrandId
    ? products.filter((p) => p.subBrandId === parseInt(form.subBrandId))
    : [];

  const set = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "brandId") {
        next.subBrandId = "";
        next.productId = "";
      }
      if (name === "subBrandId") {
        next.productId = "";
      }
      return next;
    });
    clearError(name);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate(form)) return;
    if (maxCap && parseInt(form.qtyOrder) > maxCap) {
      return setQtyErr(`Max ${maxCap.toLocaleString("id-ID")} cartons per order (biggest truck). Split it into several orders`);
    }
    setLoading(true);
    await onSubmit(
      {
        ...form,
        brandId: parseInt(form.brandId),
        subBrandId: parseInt(form.subBrandId),
        productId: parseInt(form.productId),
        qtyOrder: parseInt(form.qtyOrder),
      },
      editData?.id,
    );
    setLoading(false);
  };

  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      style={{ background: "rgba(0,0,0,0.5)" }}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
        style={{ border: "1px solid #e2e8f0" }}
      >
        <div
          className="flex items-center justify-between px-6 py-4 sticky top-0 bg-white"
          style={{ borderBottom: "1px solid #f1f5f9" }}
        >
          <span className="text-sm font-bold" style={{ color: "#1e293b" }}>
            {editData ? "Edit Leadtime" : "Tambah Leadtime"}
          </span>
          <button onClick={onClose} style={{ color: "#94a3b8" }}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div>
            <label style={ls}>
              Brand <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <select
              value={form.brandId}
              onChange={(e) => set("brandId", e.target.value)}
              style={{ ...ic(errors.brandId), appearance: "none" }}
            >
              <option value="">Pilih Brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <Err msg={errors.brandId} />
          </div>

          <div>
            <label style={ls}>
              Sub Brand <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <select
              value={form.subBrandId}
              onChange={(e) => set("subBrandId", e.target.value)}
              disabled={!form.brandId}
              style={{
                ...ic(errors.subBrandId),
                appearance: "none",
                opacity: !form.brandId ? 0.4 : 1,
                cursor: !form.brandId ? "not-allowed" : "pointer",
              }}
            >
              <option value="">
                {form.brandId ? "Pilih Sub Brand" : "Pilih Brand dulu"}
              </option>
              {filteredSub.map((sb) => (
                <option key={sb.id} value={sb.id}>
                  {sb.name}
                </option>
              ))}
            </select>
            <Err msg={errors.subBrandId} />
          </div>

          <div>
            <label style={ls}>
              Product <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <SearchableDropdown
              options={filteredProd.map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              value={form.productId}
              onChange={(val) => set("productId", val)}
              placeholder={
                form.subBrandId ? "Pilih Product" : "Pilih Sub Brand dulu"
              }
              disabled={!form.subBrandId}
              hasError={!!errors.productId}
            />
            <Err msg={errors.productId} />
          </div>

          <div>
            <label style={ls}>
              Qty Order<span style={{ color: "#ef4444" }}>*</span>
            </label>
            <input
              type="number"
              value={form.qtyOrder}
              onChange={(e) => { set("qtyOrder", e.target.value); setQtyErr(""); }}
              placeholder="0"
              style={ic(errors.qtyOrder)}
              min="1"
            />
            <Err msg={errors.qtyOrder || qtyErr} />
          </div>

          {/* Tanggal otomatis: pesanan hanya untuk hari ini, ETA H+3 — tidak bisa diubah */}
          {(() => {
            const out = editData?.tanggalKeluarPabrik || todayIso();
            const eta = editData?.eta || addDaysIso(out, ETA_DAYS);
            const box = { ...ic(false), background: "#f1f5f9", color: "#475569" };
            return (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label style={ls}>Tgl Keluar Pabrik</label>
                  <div style={box}>{fmtDay(out)}{!editData && " (today)"}</div>
                </div>
                <div>
                  <label style={ls}>ETA</label>
                  <div style={box}>{fmtDay(eta)} <span className="text-xs">(+{ETA_DAYS} days)</span></div>
                </div>
                {!editData && (
                  <p className="col-span-2 text-[11px] -mt-1" style={{ color: "#94a3b8" }}>
                    Orders are for today only. Late after the ETA; cancelled automatically if not delivered by {fmtDay(addDaysIso(out, CANCEL_AFTER_DAYS))}.
                  </p>
                )}
              </div>
            );
          })()}

          {/* Surat Jalan: status On Process → otomatis masuk SJ Sell In (driver dipilih di Order Tracking) */}
          {arrived && !lockedSJ ? (
            <div className="rounded-lg p-3 text-xs flex gap-2" style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#065f46" }}>
              <Truck size={15} className="shrink-0" />
              <span>This order already arrived (<strong>{editData.status}</strong>) and its stock is recorded. Only notes can be changed.</span>
            </div>
          ) : lockedSJ ? (
            <div className="rounded-lg p-3 text-xs flex gap-2" style={{ background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e" }}>
              <Truck size={15} className="shrink-0" />
              <span>In surat jalan <strong>{editData.deliveryNote.sjNo}</strong> ({stepLabel(editData.deliveryNote.trackingStep)}). Only notes can be changed here — manage it in Order Tracking.</span>
            </div>
          ) : (
            <div className="rounded-lg p-3 text-xs flex gap-2" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", color: "#475569" }}>
              <Truck size={15} className="shrink-0" style={{ color: "#2563eb" }} />
              <span>New orders are <strong>On Process</strong> and automatically join a <strong>Sell In surat jalan</strong> (same factory, departure date & ETA, up to {maxCap ? maxCap.toLocaleString("id-ID") : "…"} cartons = the biggest truck in Master Table → Trucks). <strong>Delivered / Delayed</strong> are set by the driver's trip, not here.</span>
            </div>
          )}

          <div>
            <label style={ls}>Status <span style={{ color: "#ef4444" }}>*</span></label>
            {locked || !editData ? (
              <div style={{ ...ic(false), background: "#f1f5f9", color: "#64748b" }}>
                {form.status}{locked ? " (follows the surat jalan)" : " (new orders start here)"}
              </div>
            ) : (
              <select
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
                style={{ ...ic(errors.status), appearance: "none", color: form.status ? "#1e293b" : "#94a3b8" }}
              >
                <option value="" disabled hidden>Pilih Status</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s} style={{ color: "#1e293b" }}>{s}</option>
                ))}
              </select>
            )}
            <Err msg={errors.status} />
          </div>

          <div>
            <label style={ls}>Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Catatan tambahan..."
              rows={3}
              style={{ ...ic(false), resize: "vertical" }}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-lg text-sm font-semibold"
              style={{
                background: "#f1f5f9",
                color: "#64748b",
                border: "1px solid #e2e8f0",
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ background: "#2563eb" }}
            >
              {loading ? "Menyimpan..." : editData ? "Update" : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
export default FormLeadtime;