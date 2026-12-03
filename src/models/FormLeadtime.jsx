import React, { useState, useEffect } from "react";
import { X, AlertCircle, Truck } from "lucide-react";
import SearchableDropdown from "../components/SearchableDropdown";
import { useFormValidation, v } from "../hooks/useFormValidation";
import { getLocations, getDrivers } from "../services/trackingService";
import { stepLabel, fullAddress } from "../constants/tracking";

const STATUS_OPTIONS = ["On Process", "Delivered", "Delayed", "Cancelled"];
const RULES = {
  brandId: v.positiveInt("Brand"),
  subBrandId: v.positiveInt("Sub Brand"),
  productId: v.positiveInt("Product"),
  qtyOrder: v.int("Qty Order", 1),
  eta: (val, form) =>
    v.requiredDate("ETA")(val) || v.etaAfterFactory()(val, form),
  // Pilih driver → status otomatis On Process, jadi tidak wajib dipilih
  status: (val, form) => (form.driverId ? null : v.required("Status")(val)),
  originId: (val, form) => (form.driverId && !val ? "Origin wajib dipilih kalau ada driver" : null),
  destinationId: (val, form) => (form.driverId && !val ? "Destination wajib dipilih kalau ada driver" : null),
  tanggalKeluarPabrik: v.requiredDate("Tgl Keluar Pabrik"),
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
  originId: "",
  destinationId: "",
  driverId: "",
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
  const [locations, setLocations] = useState([]);
  const [drivers, setDrivers] = useState([]);

  // Lokasi & driver untuk Order Tracking (diambil tiap form dibuka supaya selalu terbaru)
  useEffect(() => {
    if (!isOpen) return;
    getLocations().then((r) => r.success && setLocations(r.data));
    getDrivers().then((r) => r.success && setDrivers(r.data));
  }, [isOpen]);
  const factories = locations.filter((l) => l.type === "factory");
  const warehouses = locations.filter((l) => l.type === "warehouse");
  const tracked = !!editData?.trackingStep; // pengiriman ini sudah masuk Order Tracking
  const autoStatus = !!form.driverId && !tracked; // status otomatis On Process

  useEffect(() => {
    setForm(
      editData
        ? {
            brandId: editData.brandId ?? "",
            subBrandId: editData.subBrandId ?? "",
            productId: editData.productId ?? "",
            qtyOrder: editData.qtyOrder ?? "",
            eta: editData.eta ?? "",
            // status lama (Pending / In Transit) dikosongkan supaya dipilih ulang
            status: STATUS_OPTIONS.includes(editData.status) ? editData.status : "",
            tanggalKeluarPabrik: editData.tanggalKeluarPabrik ?? "",
            notes: editData.notes ?? "",
            originId: editData.originId ?? "",
            destinationId: editData.destinationId ?? "",
            driverId: editData.driverId ?? "",
          }
        : EMPTY,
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
    setLoading(true);
    await onSubmit(
      {
        ...form,
        brandId: parseInt(form.brandId),
        subBrandId: parseInt(form.subBrandId),
        productId: parseInt(form.productId),
        qtyOrder: parseInt(form.qtyOrder),
        originId: form.originId ? parseInt(form.originId) : null,
        destinationId: form.destinationId ? parseInt(form.destinationId) : null,
        driverId: form.driverId ? parseInt(form.driverId) : null,
        ...(autoStatus ? { status: "On Process" } : {}),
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
              onChange={(e) => set("qtyOrder", e.target.value)}
              placeholder="0"
              style={ic(errors.qtyOrder)}
              min="1"
            />
            <Err msg={errors.qtyOrder} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label style={ls}>Tgl Keluar Pabrik <span style={{color:"#ef4444"}}>*</span></label>
              <input
                type="date"
                value={form.tanggalKeluarPabrik}
                onChange={(e) => set("tanggalKeluarPabrik", e.target.value)}
                style={ic(errors.tanggalKeluarPabrik)}
              />
              <Err msg={errors.tanggalKeluarPabrik} />
            </div>
            <div>
              <label style={ls}>
                ETA <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <input
                type="date"
                value={form.eta}
                onChange={(e) => set("eta", e.target.value)}
                style={ic(errors.eta)}
              />
              <Err msg={errors.eta} />
            </div>
          </div>

          {/* ── Order Tracking (opsional): pilih driver → driver update tahap pengiriman dari HP */}
          <div className="rounded-lg p-4 flex flex-col gap-3" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
            <div className="flex items-center gap-2">
              <Truck size={15} style={{ color: "#2563eb" }} />
              <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#475569" }}>Order Tracking</span>
              <span className="text-xs" style={{ color: "#94a3b8" }}>{tracked ? `· ${stepLabel(editData.trackingStep)}` : "· optional"}</span>
            </div>
            <div>
              <label style={ls}>Driver</label>
              <select value={form.driverId} onChange={(e) => set("driverId", e.target.value)}
                disabled={tracked && ["Delivered", "Cancelled"].includes(editData.status)}
                style={{ ...ic(errors.driverId), appearance: "none" }}>
                <option value="" disabled={tracked}>{tracked ? "Choose driver" : "No driver (no tracking)"}</option>
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.username}</option>)}
              </select>
              {drivers.length === 0 && <span className="text-xs" style={{ color: "#94a3b8" }}>No driver accounts yet — add one in User.</span>}
            </div>
            {(form.driverId || tracked) && (
              <>
                <div>
                  <label style={ls}>Origin (Factory) <span style={{ color: "#ef4444" }}>*</span></label>
                  <select value={form.originId} onChange={(e) => set("originId", e.target.value)} style={{ ...ic(errors.originId), appearance: "none" }}>
                    <option value="">Choose factory</option>
                    {factories.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  {form.originId && <span className="text-xs" style={{ color: "#94a3b8" }}>{fullAddress(locations.find((l) => l.id === parseInt(form.originId)))}</span>}
                  <Err msg={errors.originId} />
                </div>
                <div>
                  <label style={ls}>Destination (Warehouse) <span style={{ color: "#ef4444" }}>*</span></label>
                  <select value={form.destinationId} onChange={(e) => set("destinationId", e.target.value)} style={{ ...ic(errors.destinationId), appearance: "none" }}>
                    <option value="">Choose warehouse</option>
                    {warehouses.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  {form.destinationId && <span className="text-xs" style={{ color: "#94a3b8" }}>{fullAddress(locations.find((l) => l.id === parseInt(form.destinationId)))}</span>}
                  <Err msg={errors.destinationId} />
                </div>
                {(factories.length === 0 || warehouses.length === 0) && (
                  <span className="text-xs" style={{ color: "#d97706" }}>Add a Factory and a Warehouse first in Master Table → Locations.</span>
                )}
              </>
            )}
          </div>

          <div>
            <label style={ls}>Status {!autoStatus && <span style={{ color: "#ef4444" }}>*</span>}</label>
            {autoStatus ? (
              <div style={{ ...ic(false), background: "#f1f5f9", color: "#64748b" }}>On Process (automatic — the driver updates it)</div>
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