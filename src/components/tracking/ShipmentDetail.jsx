/**
 * ShipmentDetail.jsx
 * Panel detail 1 pengiriman di halaman Order Tracking: tahap, rute + alamat, qty, batch FEFO, galeri foto, dan riwayat.
 * Admin bisa membatalkan pengiriman yang belum selesai (outbound yang sudah dimuat → stok dikembalikan).
 */
import { useEffect, useState } from "react";
import { X, MapPin, Phone, AlertTriangle, Ban } from "lucide-react";
import StatusChip from "../detail/StatusChip";
import { StepProgress, Timeline, DirectionTag } from "./TrackingTimeline";
import PhotoGallery from "./PhotoGallery";
import { getTrackingDetail, cancelShipment } from "../../services/trackingService";
import { LAST_STEP, stepLabel, fullAddress } from "../../constants/tracking";
import { ACCOUNT_LABEL } from "../../constants/accounts";

const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

function Place({ label, loc }) {
  return (
    <div className="flex gap-2.5 flex-1 min-w-0">
      <MapPin size={16} className="shrink-0 mt-0.5" style={{ color: "#94a3b8" }} />
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>{label}</p>
        <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{loc?.name || "—"}</p>
        <p className="text-xs" style={{ color: "#64748b" }}>{fullAddress(loc)}</p>
        {loc?.phone && (
          <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "#64748b" }}>
            <Phone size={11} /> {loc.pic ? `${loc.pic} · ` : ""}{loc.phone}
          </p>
        )}
      </div>
    </div>
  );
}

const Stat = ({ label, value, tone = "#1e293b" }) => (
  <div className="rounded-lg p-3" style={{ background: "#f8fafc" }}>
    <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>{label}</p>
    <p className="text-lg font-bold" style={{ color: tone }}>{value ?? "—"}</p>
  </div>
);

export default function ShipmentDetail({ id, refreshKey = 0, isAdmin, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    setData(null); setCancelOpen(false); setReason(""); setError("");
  }, [id]);
  // Muat data saat dibuka & tiap halaman refresh otomatis (tanpa menutup form pembatalan)
  useEffect(() => {
    if (!id) return;
    getTrackingDetail(id).then((r) => r.success && setData(r.data));
  }, [id, refreshKey]);

  if (!id) return null;

  const active = data && ["On Process", "Delayed"].includes(data.status);
  const batches = data?.stockBatches ? JSON.parse(data.stockBatches) : [];

  const doCancel = async () => {
    if (!reason.trim()) return setError("Write the reason");
    setSaving(true);
    const res = await cancelShipment(id, reason.trim());
    setSaving(false);
    if (!res.success) return setError(res.message);
    setData(res.data);
    setCancelOpen(false);
    onChanged?.(res.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(15,23,42,0.45)" }} onClick={onClose}>
      <div className="bg-white w-full max-w-xl h-full overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between px-6 py-4 sticky top-0 bg-white z-10" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <div className="min-w-0">
            {data && (
              <div className="flex items-center gap-2 mb-1">
                <DirectionTag direction={data.direction} />
                <span className="text-xs font-semibold" style={{ color: "#94a3b8" }}>{data.shipmentNo || `Order #${data.id}`}</span>
              </div>
            )}
            <p className="text-base font-bold" style={{ color: "#1e293b" }}>{data?.product?.name || "Loading..."}</p>
          </div>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={20} /></button>
        </div>

        {data && (
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <StatusChip value={data.status} />
                <span className="text-xs" style={{ color: "#64748b" }}>Step {data.trackingStep}/{LAST_STEP} · {stepLabel(data.trackingStep)}</span>
              </div>
              <span className="text-xs" style={{ color: "#64748b" }}>ETA <strong>{fmtDay(data.eta)}</strong></span>
            </div>

            <StepProgress step={data.trackingStep} cancelled={data.status === "Cancelled"} />

            {data.status === "Delayed" && data.notes && (
              <div className="flex gap-2 p-3 rounded-lg text-sm" style={{ background: "#fef2f2", color: "#b91c1c" }}>
                <AlertTriangle size={16} className="shrink-0 mt-0.5" /> <span>{data.notes}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl" style={{ border: "1px solid #e2e8f0" }}>
              <Place label="From" loc={data.origin} />
              <Place label="To" loc={data.destination} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Ordered" value={data.qtyOrder} />
              <Stat label="Loaded" value={data.qtyLoaded} />
              <Stat label="Received" value={data.qtyReceived} tone="#15803d" />
              <Stat label="Damaged" value={data.qtyDamaged} tone={data.qtyDamaged ? "#b91c1c" : "#1e293b"} />
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <span style={{ color: "#94a3b8" }}>Driver</span><span className="font-semibold" style={{ color: "#1e293b" }}>{data.driver?.username || "—"}</span>
              <span style={{ color: "#94a3b8" }}>Channel</span><span style={{ color: "#1e293b" }}>{ACCOUNT_LABEL[data.account] || data.account}</span>
              <span style={{ color: "#94a3b8" }}>Brand</span><span style={{ color: "#1e293b" }}>{data.brand?.name} · {data.sub_brand?.name}</span>
              <span style={{ color: "#94a3b8" }}>Created</span><span style={{ color: "#1e293b" }}>{fmtDay(data.tanggalKeluarPabrik)}</span>
              {data.receivedBy && (<>
                <span style={{ color: "#94a3b8" }}>Received by</span><span className="font-semibold" style={{ color: "#15803d" }}>{data.receivedBy}</span>
              </>)}
            </div>

            {batches.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#64748b" }}>Stock taken (FEFO)</p>
                <div className="flex flex-wrap gap-2">
                  {batches.map((b) => (
                    <span key={b.expiredDate} className="text-xs px-2.5 py-1 rounded-full" style={{ background: "#ecfeff", color: "#0e7490" }}>
                      {b.qty} ctn · exp {fmtDay(b.expiredDate)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <PhotoGallery logs={data.logs} />

            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#64748b" }}>Timeline</p>
              <Timeline logs={data.logs} />
            </div>

            {isAdmin && active && !cancelOpen && (
              <button onClick={() => setCancelOpen(true)} className="w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2"
                style={{ color: "#ef4444", border: "1px solid #fecaca", background: "white" }}>
                <Ban size={15} /> Cancel Shipment
              </button>
            )}
            {cancelOpen && (
              <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
                <p className="text-sm" style={{ color: "#b91c1c" }}>
                  The driver will no longer see this shipment.
                  {data.direction === "outbound" && data.stockApplied && " The loaded cartons go back to the warehouse stock."}
                </p>
                <textarea value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }} rows={2} maxLength={500}
                  placeholder="Reason for cancelling" className="w-full rounded-lg p-2.5 text-sm outline-none" style={{ border: "1px solid #fecaca" }} />
                {error && <p className="text-xs font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
                <div className="flex gap-2">
                  <button onClick={() => setCancelOpen(false)} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>Back</button>
                  <button onClick={doCancel} disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#ef4444" }}>
                    {saving ? "Cancelling..." : "Confirm Cancel"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}