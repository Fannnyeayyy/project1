/**
 * Driver.jsx
 * Halaman khusus role driver (dibuat untuk HP). Driver hanya melihat pengiriman yang ditugaskan admin.
 *   - My Tasks : pengiriman aktif dalam bentuk kartu ringkas (HP 1 kolom, laptop 3 kolom).
 *                Klik kartu → panel detail: alamat, telepon, Maps, timeline, dan satu tombol besar untuk maju:
 *                Loaded & Verified → On the Way → Arrived (Check In) → Unloading & Inspection → Completed (Check Out)
 *   - Report Issue : status jadi Delayed + catatan untuk admin (tetap bisa lanjut tahap berikutnya)
 *   - History  : pengiriman yang sudah selesai / dibatalkan
 * Foto (maks. 3) bisa dilampirkan di tiap tahap & lapor kendala. Check In menyimpan lokasi GPS,
 * Check Out wajib isi nama penerima. Daftar tugas refresh otomatis tiap 30 detik.
 * Driver tidak bisa membuka Dashboard, Detail, Master Table, User, maupun Activity Log.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  LogOut, Truck, RefreshCw, MapPin, Phone, Package, AlertTriangle, ArrowRight,
  CheckCircle2, X, Navigation, ClipboardList, History as HistoryIcon,
} from "lucide-react";
import BrandMark from "../components/BrandMark";
import StatusChip from "../components/detail/StatusChip";
import Toast from "../components/Toast";
import { clearSession } from "../utils/auth";
import { getMyTasks, advanceStep, reportIssue } from "../services/trackingService";
import { LAST_STEP, NEXT_ACTION, stepLabel, fullAddress } from "../constants/tracking";
import { StepProgress, Timeline, DirectionTag } from "../components/tracking/TrackingTimeline";
import PhotoPicker from "../components/tracking/PhotoPicker";
import PhotoGallery from "../components/tracking/PhotoGallery";
import { getGps } from "../utils/imageCompress";

const ISSUE_PRESETS = ["Traffic jam", "Vehicle breakdown", "Bad weather", "Waiting to unload", "Goods not ready at origin"];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const mapsUrl = (loc) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(loc))}`;

// ── Asal / tujuan ───────────────────────────────────────────────────────────
function Place({ label, loc, highlight }) {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: highlight ? "#dbeafe" : "#f1f5f9" }}>
        <MapPin size={16} style={{ color: highlight ? "#2563eb" : "#64748b" }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>{label}</p>
        <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{loc?.name || "—"}</p>
        <p className="text-xs" style={{ color: "#64748b" }}>{fullAddress(loc)}</p>
        <div className="flex flex-wrap gap-3 mt-1">
          {loc?.phone && (
            <a href={`tel:${loc.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "#2563eb" }}>
              <Phone size={12} /> {loc.pic ? `${loc.pic} · ` : ""}{loc.phone}
            </a>
          )}
          {loc && (
            <a href={mapsUrl(loc)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "#2563eb" }}>
              <Navigation size={12} /> Open in Maps
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Kartu ringkas (grid) — klik untuk membuka detail ───────────────────────
function TaskCard({ task, onOpen, history = false }) {
  const late = !history && task.eta < today();
  const delayed = task.status === "Delayed";
  return (
    <button onClick={() => onOpen(task)}
      className="bg-white rounded-2xl p-4 text-left flex flex-col gap-3 transition-all hover:shadow-md active:scale-[0.99]"
      style={{ border: `1px solid ${delayed ? "#fca5a5" : "#e2e8f0"}`, boxShadow: delayed ? "inset 4px 0 0 #ef4444" : "none" }}>
      <div className="flex items-center justify-between gap-2">
        <DirectionTag direction={task.direction} />
        <StatusChip value={task.status} />
      </div>

      {/* 1. Produk + qty */}
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug line-clamp-2" style={{ color: "#1e293b" }}>{task.product?.name}</p>
        <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "#64748b" }}>
          <Package size={12} /> {task.qtyLoaded ?? task.qtyOrder} cartons
        </p>
      </div>

      {/* 2. Rute */}
      <div className="flex items-center gap-1.5 text-xs min-w-0" style={{ color: "#475569" }}>
        <MapPin size={13} className="shrink-0" style={{ color: "#94a3b8" }} />
        <span className="truncate">{task.origin?.name || "—"}</span>
        <ArrowRight size={12} className="shrink-0" style={{ color: "#94a3b8" }} />
        <span className="truncate font-semibold">{task.destination?.name || "—"}</span>
      </div>

      {/* 3. Progres + ETA */}
      <div className="mt-auto">
        <div className="flex gap-0.5 mb-1.5">
          {Array.from({ length: LAST_STEP }, (_, i) => (
            <div key={i} className="h-1.5 flex-1 rounded-full"
              style={{ background: i < task.trackingStep ? (delayed ? "#ef4444" : task.status === "Cancelled" ? "#94a3b8" : task.status === "Delivered" ? "#10b981" : "#2563eb") : "#e2e8f0" }} />
          ))}
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold" style={{ color: "#475569" }}>{stepLabel(task.trackingStep)}</span>
          <span className="font-semibold" style={{ color: late ? "#ef4444" : "#94a3b8" }}>ETA {fmtDay(task.eta)}{late ? " · late" : ""}</span>
        </div>
      </div>
    </button>
  );
}

// ── Detail 1 pengiriman (panel) ─────────────────────────────────────────────
function TaskDetail({ task, onClose, onNext, onIssue, history = false }) {
  const next = task.trackingStep + 1;
  const late = !history && task.eta < today();
  const lastIssue = [...(task.logs || [])].reverse().find((l) => l.event === "issue");
  // Tahap 3 ke atas → tujuan yang penting, sebelum itu → asal (tempat muat)
  const atDestination = task.trackingStep >= 3;

  return (
    <Sheet title={task.shipmentNo || `Order #${task.id}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DirectionTag direction={task.direction} />
            <p className="text-base font-bold leading-snug mt-1" style={{ color: "#1e293b" }}>{task.product?.name}</p>
            <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "#64748b" }}>
              <Package size={12} /> {task.qtyLoaded ?? task.qtyOrder} cartons
              {task.qtyLoaded != null && task.qtyLoaded !== task.qtyOrder && <span>(ordered {task.qtyOrder})</span>}
              <span>· {task.brand?.name}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <StatusChip value={task.status} />
            <span className="text-xs font-semibold" style={{ color: late ? "#ef4444" : "#64748b" }}>
              ETA {fmtDay(task.eta)}{late ? " · late" : ""}
            </span>
          </div>
        </div>

        <StepProgress step={task.trackingStep} cancelled={task.status === "Cancelled"} />

        {task.status === "Delayed" && lastIssue && (
          <div className="flex gap-2 p-3 rounded-xl text-sm" style={{ background: "#fef2f2", color: "#b91c1c" }}>
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <span><strong>Issue reported:</strong> {lastIssue.note}</span>
          </div>
        )}

        {/* Aksi — paling atas supaya cepat dijangkau */}
        {!history && next <= LAST_STEP && (
          <div className="flex flex-col gap-2">
            <button onClick={() => onNext(task)}
              className="w-full py-3.5 rounded-xl text-base font-bold text-white flex items-center justify-center gap-2 active:scale-[0.99]"
              style={{ background: next === LAST_STEP ? "#16a34a" : "#2563eb" }}>
              {next === LAST_STEP ? <CheckCircle2 size={18} /> : <Truck size={18} />}
              {NEXT_ACTION[next]}
            </button>
            <button onClick={() => onIssue(task)}
              className="w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
              style={{ color: "#ef4444", background: "white", border: "1px solid #fecaca" }}>
              <AlertTriangle size={15} /> Report Issue
            </button>
          </div>
        )}

        {/* Rute */}
        <div className="flex flex-col gap-3 p-3 rounded-xl" style={{ border: "1px solid #f1f5f9" }}>
          <Place label="Pick up from" loc={task.origin} highlight={!history && !atDestination} />
          <Place label="Deliver to" loc={task.destination} highlight={!history && atDestination} />
        </div>

        {/* Hasil pemeriksaan */}
        {task.qtyReceived != null && (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl p-3" style={{ background: "#f0fdf4" }}>
              <p className="text-[11px] font-bold uppercase" style={{ color: "#16a34a" }}>Received good</p>
              <p className="text-lg font-bold" style={{ color: "#15803d" }}>{task.qtyReceived}</p>
            </div>
            <div className="rounded-xl p-3" style={{ background: task.qtyDamaged ? "#fef2f2" : "#f8fafc" }}>
              <p className="text-[11px] font-bold uppercase" style={{ color: task.qtyDamaged ? "#dc2626" : "#94a3b8" }}>Damaged / short</p>
              <p className="text-lg font-bold" style={{ color: task.qtyDamaged ? "#b91c1c" : "#94a3b8" }}>{task.qtyDamaged ?? 0}</p>
            </div>
          </div>
        )}

        {task.receivedBy && (
          <p className="text-sm" style={{ color: "#475569" }}>Received by <strong style={{ color: "#15803d" }}>{task.receivedBy}</strong></p>
        )}

        <PhotoGallery logs={task.logs} />

        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#64748b" }}>Timeline</p>
          <Timeline logs={task.logs} />
        </div>
      </div>
    </Sheet>
  );
}

// ── Lembar bawah (form tahap / lapor kendala) ──────────────────────────────
function Sheet({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" style={{ background: "rgba(15,23,42,0.5)" }} onClick={onClose}>
      <div className={`bg-white w-full ${wide ? "sm:max-w-lg" : "sm:max-w-md"} rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 sticky top-0 bg-white" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <span className="text-base font-bold" style={{ color: "#1e293b" }}>{title}</span>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

const inp = { border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 14px", fontSize: 16, width: "100%", outline: "none", color: "#1e293b" };
const lbl = { fontSize: 12, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" };

function StepForm({ task, onCancel, onDone }) {
  const next = task.trackingStep + 1;
  const loaded = task.qtyLoaded ?? task.qtyOrder;
  const [shipmentNo, setShipmentNo] = useState("");
  const [qtyLoaded, setQtyLoaded] = useState(String(task.qtyOrder));
  const [qtyReceived, setQtyReceived] = useState(String(loaded));
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [receivedBy, setReceivedBy] = useState("");
  const [gps, setGps] = useState(next === 4 ? "loading" : null); // Check In: lokasi diambil otomatis
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (next !== 4) return;
    getGps().then((g) => setGps(g || "none"));
  }, [next]);

  const received = parseInt(qtyReceived);
  const damaged = isNaN(received) ? 0 : Math.max(0, loaded - received);

  const submit = async () => {
    setError("");
    const body = { step: next, note, photos };
    if (next === 4 && gps && typeof gps === "object") Object.assign(body, gps);
    if (next === LAST_STEP) {
      if (!receivedBy.trim()) return setError("Fill in the receiver's name");
      body.receivedBy = receivedBy.trim();
    }
    if (next === 2) {
      if (!shipmentNo.trim()) return setError("Fill in the delivery note (surat jalan) number");
      const q = parseInt(qtyLoaded);
      if (isNaN(q) || q < 1) return setError("Loaded quantity must be at least 1");
      if (q > task.qtyOrder) return setError(`Loaded quantity can't exceed the order (${task.qtyOrder})`);
      Object.assign(body, { shipmentNo: shipmentNo.trim(), qtyLoaded: q });
    }
    if (next === 5) {
      if (isNaN(received) || received < 0) return setError("Fill in the quantity received in good condition");
      if (received > loaded) return setError(`Can't exceed the loaded quantity (${loaded})`);
      if (damaged > 0 && !note.trim()) return setError("Some goods are damaged / short — add a note");
      body.qtyReceived = received;
    }
    setSaving(true);
    const res = await advanceStep(task.id, body);
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  return (
    <Sheet title={stepLabel(next)} onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "#64748b" }}>
          <strong style={{ color: "#1e293b" }}>{task.product?.name}</strong>
          <br />Step {next} of {LAST_STEP}
        </p>

        {next === 2 && (
          <>
            <div>
              <label style={lbl}>Delivery note no. (surat jalan)</label>
              <input value={shipmentNo} onChange={(e) => setShipmentNo(e.target.value)} placeholder="e.g. SJ-20261203-01" style={inp} maxLength={50} autoFocus />
            </div>
            <div>
              <label style={lbl}>Cartons loaded</label>
              <input type="number" inputMode="numeric" min="1" max={task.qtyOrder} value={qtyLoaded} onChange={(e) => setQtyLoaded(e.target.value)} style={inp} />
              <span className="text-xs" style={{ color: "#94a3b8" }}>Ordered: {task.qtyOrder} cartons. Check the count matches the delivery note.</span>
            </div>
            {task.direction === "outbound" && (
              <div className="rounded-xl p-3 text-sm" style={{ background: "#ecfeff", color: "#0e7490" }}>
                These cartons are taken out of the warehouse stock, nearest expiry date first (FEFO).
              </div>
            )}
          </>
        )}

        {next === 3 && <p className="text-sm" style={{ color: "#475569" }}>Leaving <strong>{task.origin?.name}</strong> for <strong>{task.destination?.name}</strong>.</p>}
        {next === 4 && <p className="text-sm" style={{ color: "#475569" }}>Confirm you have arrived at <strong>{task.destination?.name}</strong>.</p>}

        {next === 5 && (
          <>
            <div>
              <label style={lbl}>{task.direction === "outbound" ? "Cartons accepted by customer" : "Cartons received in good condition"}</label>
              <input type="number" inputMode="numeric" min="0" max={loaded} value={qtyReceived} onChange={(e) => setQtyReceived(e.target.value)} style={inp} autoFocus />
              <span className="text-xs" style={{ color: "#94a3b8" }}>Loaded: {loaded} cartons</span>
            </div>
            <div className="rounded-xl p-3 flex justify-between items-center" style={{ background: damaged ? "#fef2f2" : "#f0fdf4" }}>
              <span className="text-sm font-semibold" style={{ color: damaged ? "#b91c1c" : "#15803d" }}>Damaged / short</span>
              <span className="text-xl font-bold" style={{ color: damaged ? "#b91c1c" : "#15803d" }}>{damaged}</span>
            </div>
          </>
        )}

        {next === 6 && (
          <div className="rounded-xl p-3 text-sm" style={{ background: "#f0fdf4", color: "#15803d" }}>
            {task.direction === "outbound"
              ? <>Delivery to <strong>{task.destination?.name}</strong> is complete: <strong>{task.qtyReceived ?? loaded} cartons</strong> received by the customer.</>
              : <>Finishing this delivery adds <strong>{task.qtyReceived ?? loaded} cartons</strong> to the warehouse stock.</>}
          </div>
        )}

        {next === 4 && (
          <div className="rounded-xl p-3 text-sm flex items-center gap-2"
            style={gps === "loading" ? { background: "#f1f5f9", color: "#64748b" } : gps === "none" ? { background: "#fffbeb", color: "#b45309" } : { background: "#eff6ff", color: "#1d4ed8" }}>
            <MapPin size={15} />
            {gps === "loading" ? "Getting your location..." : gps === "none" ? "Location not available (allow location access). You can still check in." : `Location captured (±${gps.accuracy} m)`}
          </div>
        )}

        {next === LAST_STEP && (
          <div>
            <label style={lbl}>Receiver's name (required)</label>
            <input value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} maxLength={100}
              placeholder={task.destination?.pic ? `e.g. ${task.destination.pic}` : "Who received the goods?"} style={inp} />
          </div>
        )}

        <PhotoPicker value={photos} onChange={setPhotos}
          label={next === 2 ? "Photo of loaded goods / delivery note" : next === 5 ? "Photo of goods (damaged ones too)" : next === LAST_STEP ? "Photo of signed delivery note" : "Photos (optional)"} />

        <div>
          <label style={lbl}>Note {next === 5 && damaged > 0 ? "(required)" : "(optional)"}</label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500}
            placeholder={next === 5 ? "e.g. 2 cartons dented" : "Anything the admin should know"} style={{ ...inp, resize: "vertical" }} />
        </div>

        {error && <p className="text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}

        <button onClick={submit} disabled={saving || gps === "loading"} className="w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-50"
          style={{ background: next === LAST_STEP ? "#16a34a" : "#2563eb" }}>
          {saving ? "Saving..." : `Confirm: ${NEXT_ACTION[next]}`}
        </button>
      </div>
    </Sheet>
  );
}

function IssueForm({ task, onCancel, onDone }) {
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!note.trim()) return setError("Describe the issue");
    setSaving(true);
    const gps = await getGps(5000); // lokasi kejadian (kalau diizinkan)
    const res = await reportIssue(task.id, { note: note.trim(), photos, ...(gps || {}) });
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  return (
    <Sheet title="Report Issue" onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "#64748b" }}>
          The shipment becomes <strong style={{ color: "#ef4444" }}>Delayed</strong> and the admin sees your note. You can still continue the next steps.
        </p>
        <div className="flex flex-wrap gap-2">
          {ISSUE_PRESETS.map((p) => (
            <button key={p} onClick={() => { setNote(p); setError(""); }} className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={note === p ? { background: "#ef4444", color: "white" } : { background: "#fef2f2", color: "#b91c1c" }}>{p}</button>
          ))}
        </div>
        <textarea value={note} onChange={(e) => { setNote(e.target.value); setError(""); }} rows={3} maxLength={500}
          placeholder="What happened?" style={{ ...inp, resize: "vertical" }} />
        <PhotoPicker value={photos} onChange={setPhotos} label="Photo of the problem (flat tyre, damaged goods, ...)" />
        {error && <p className="text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
        <button onClick={submit} disabled={saving} className="w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-50" style={{ background: "#ef4444" }}>
          {saving ? "Sending..." : "Send to Admin"}
        </button>
      </div>
    </Sheet>
  );
}

// ── Halaman ─────────────────────────────────────────────────────────────────
export default function Driver() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [tab, setTab] = useState("active");
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stepTask, setStepTask] = useState(null);
  const [issueTask, setIssueTask] = useState(null);
  const [openId, setOpenId] = useState(null); // detail pengiriman yang sedang dibuka
  const [toast, setToast] = useState(null);

  // silent = refresh otomatis di belakang (tanpa ikon loading & tanpa pesan error)
  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    const [a, h] = await Promise.all([getMyTasks("active"), getMyTasks("history")]);
    if (a.success) setTasks(a.data);
    if (h.success) setHistory(h.data);
    if (!a.success && !silent) setToast({ message: a.message, type: "error" });
    if (!silent) setLoading(false);
  };
  useEffect(() => {
    load();
    // Tugas baru dari admin muncul sendiri: refresh tiap 30 detik (hanya saat halaman sedang dibuka)
    const timer = setInterval(() => { if (!document.hidden) load(true); }, 30000);
    return () => clearInterval(timer);
  }, []);

  const done = (message) => {
    setStepTask(null);
    setIssueTask(null);
    setToast({ message, type: "success" });
    load();
  };

  const logout = () => { clearSession(); navigate("/login"); };
  const list = tab === "active" ? tasks : history;
  // Ambil dari data terbaru, jadi setelah update tahap isi panel ikut berubah (selesai → pindah ke History)
  const openTask = tasks.find((t) => t.id === openId) || history.find((t) => t.id === openId);
  const openIsHistory = !!openTask && !tasks.some((t) => t.id === openId);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#f1f5f9" }}>
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 bg-white sticky top-0 z-30" style={{ borderBottom: "1px solid #e2e8f0" }}>
        <BrandMark />
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{user.name || user.username || "Driver"}</p>
            <p className="text-xs" style={{ color: "#94a3b8" }}>Driver</p>
          </div>
          <button onClick={logout} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg"
            style={{ color: "#ef4444", border: "1px solid #fecaca", background: "white" }}>
            <LogOut size={15} /> <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold" style={{ color: "#1e293b" }}>Hi, {user.name || user.username || "Driver"}</h1>
            <p className="text-xs" style={{ color: "#64748b" }}>
              {tasks.length ? `${tasks.length} active ${tasks.length === 1 ? "delivery" : "deliveries"}` : "No active deliveries"}
            </p>
          </div>
          <button onClick={() => load()} disabled={loading} className="p-2.5 rounded-xl bg-white disabled:opacity-50" style={{ border: "1px solid #e2e8f0", color: "#475569" }} title="Refresh">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white w-full sm:max-w-sm" style={{ border: "1px solid #e2e8f0" }}>
          {[
            { key: "active", label: "My Tasks", icon: ClipboardList, n: tasks.length },
            { key: "history", label: "History", icon: HistoryIcon, n: history.length },
          ].map(({ key, label, icon, n }) => {
            const Icon = icon;
            return (
            <button key={key} onClick={() => setTab(key)} className="py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5"
              style={tab === key ? { background: "#2563eb", color: "white" } : { color: "#64748b" }}>
              <Icon size={15} /> {label} <span className="text-xs opacity-80">({n})</span>
            </button>
            );
          })}
        </div>

        {!loading && list.length === 0 && (
          <div className="bg-white rounded-2xl p-10 text-center" style={{ border: "1px solid #e2e8f0" }}>
            <div className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center" style={{ background: "#eff6ff" }}>
              <Truck size={26} style={{ color: "#2563eb" }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{tab === "active" ? "No deliveries assigned" : "No finished deliveries yet"}</p>
            <p className="text-xs mt-1" style={{ color: "#94a3b8" }}>{tab === "active" ? "New tasks from the admin will appear here." : "Completed and cancelled deliveries appear here."}</p>
          </div>
        )}

        {/* HP 1 kolom · tablet 2 kolom · laptop 3 kolom */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((t) => (
            <TaskCard key={t.id} task={t} history={tab === "history"} onOpen={(x) => setOpenId(x.id)} />
          ))}
        </div>
      </main>

      {openTask && (
        <TaskDetail task={openTask} history={openIsHistory} onClose={() => setOpenId(null)} onNext={setStepTask} onIssue={setIssueTask} />
      )}

      {stepTask && <StepForm task={stepTask} onCancel={() => setStepTask(null)} onDone={done} />}
      {issueTask && <IssueForm task={issueTask} onCancel={() => setIssueTask(null)} onDone={done} />}
      <Toast isOpen={!!toast} message={toast?.message} type={toast?.type} onClose={() => setToast(null)} duration={3000} />
    </div>
  );
}