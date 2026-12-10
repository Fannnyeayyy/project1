/**
 * Driver.jsx — halaman driver (dibuat untuk HP). Datanya PER SURAT JALAN, bukan per SKU.
 *   - "Waiting for you"  : SJ yang ditugaskan admin. Buka → cek semua SKU → Accept ("ini SJ saya").
 *                          1 driver hanya bisa menjalankan 1 SJ dalam satu waktu.
 *   - "In progress"      : tombol besar untuk tahap berikutnya:
 *                          Load Goods (qty per SKU) → Verify SJ (bersama petugas) → Start Trip →
 *                          Check In di tiap tujuan (GPS) → Unload & Inspect per SKU (diterima / kurang / rusak + penerima)
 *   - Report Issue       : status Delayed + catatan + foto untuk admin (tetap bisa lanjut)
 *   - Late Reason        : lewat ETA (H+3) & belum check in → WAJIB isi alasan sebelum bisa lanjut langkah berikutnya
 *   - Returned           : hari ke-10 belum check in → SJ batal otomatis (Returning); bawa barang balik lalu tekan Returned
 *   - Force Majeure      : bencana / jalan ditutup → diajukan ke admin; kalau disetujui, telatnya tidak dihitung di KPI
 *   - History            : SJ yang sudah selesai / dibatalkan + KPI driver 90 hari terakhir
 * Daftar SJ refresh otomatis tiap 30 detik.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  LogOut, Truck, RefreshCw, MapPin, Phone, Package, AlertTriangle, ArrowRight, CheckCircle2, X, Navigation,
  ClipboardList, History as HistoryIcon, ClipboardCheck, Inbox, CalendarClock, ShieldAlert, Gauge, Undo2, Radio,
} from "lucide-react";
import BrandMark from "../components/BrandMark";
import StatusChip from "../components/detail/StatusChip";
import Toast from "../components/Toast";
import { clearSession } from "../utils/auth";
import { getMySJ, advanceStep, reportIssue, explainDelay, returnSJ, requestFM, getMyKpi, sendPosition } from "../services/trackingService";
import {
  LAST_STEP, STEPS, NEXT_ACTION, stepLabel, fullAddress, mapsPoint, sjTotals, fmtPct, fmtRp, fmtDay, fmtDayShort,
  currentStop, isLateSJ, etaWarning, fmtPctFloor, FM_STATUS, lastLog, isRunningSJ, lateStopOf, needsDelayReason, cutoffOf,
  isMovingSJ, POSITION_EVERY_MIN,
} from "../constants/tracking";
import { StepProgress, Timeline, DirectionTag } from "../components/tracking/TrackingTimeline";
import PhotoPicker from "../components/tracking/PhotoPicker";
import PhotoGallery from "../components/tracking/PhotoGallery";
import { getGps } from "../utils/imageCompress";

const ISSUE_PRESETS = ["Traffic jam", "Vehicle breakdown", "Flat tyre", "Bad weather", "Waiting to unload", "Goods not ready at origin"];
const DELAY_PRESETS = ["Heavy traffic", "Vehicle breakdown", "Flat tyre", "Waiting to load / unload", "Road closed, taking a detour", "Bad weather"];
const FM_PRESETS = ["Flood on the route", "Landslide, road closed", "Road closed by police / accident", "Natural disaster", "Riot / demonstration"];
// Ada titik peta → buka tepat di koordinatnya; belum ada → cari pakai alamat
const mapsUrl = (loc) => (loc?.latitude != null && loc?.longitude != null
  ? mapsPoint(loc.latitude, loc.longitude)
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(loc))}`);
const inp = { border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 14px", fontSize: 16, width: "100%", outline: "none", color: "#1e293b", background: "white" };
const lbl = { fontSize: 12, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" };
const numInp = { ...inp, padding: "8px 6px", fontSize: 15, textAlign: "center", width: 64 };

// ── Lembar bawah (form / detail) ─────────────────────────────────────────────
function Sheet({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" style={{ background: "rgba(15,23,42,0.5)" }} onClick={onClose}>
      <div className={`bg-white w-full ${wide ? "sm:max-w-xl" : "sm:max-w-md"} rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 sticky top-0 bg-white z-10" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <span className="text-base font-bold" style={{ color: "#1e293b" }}>{title}</span>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Place({ label, loc, highlight, extra }) {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: highlight ? "#dbeafe" : "#f1f5f9" }}>
        <MapPin size={16} style={{ color: highlight ? "#2563eb" : "#64748b" }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>{label}</p>
        <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{loc?.name || "—"}</p>
        <p className="text-xs" style={{ color: "#64748b" }}>{fullAddress(loc)}</p>
        {extra}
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

// ── Kartu ringkas 1 SJ (grid) ───────────────────────────────────────────────
function SJCard({ sj, onOpen }) {
  const t = sjTotals(sj);
  const late = isLateSJ(sj);
  const warn = etaWarning(sj);
  const delayed = sj.status === "Delayed";
  const stop = currentStop(sj) || sj.stops[sj.stops.length - 1];
  const fm = FM_STATUS[sj.fmStatus];
  const returning = sj.status === "Returning";
  const color = returning ? "#db2777" : delayed ? "#ef4444" : sj.status === "Cancelled" ? "#94a3b8" : sj.status?.startsWith("Delivered") ? "#10b981" : "#2563eb";
  return (
    <button onClick={() => onOpen(sj)} className="bg-white rounded-2xl p-4 text-left flex flex-col gap-3 transition-all hover:shadow-md active:scale-[0.99]"
      style={{ border: `1px solid ${returning ? "#f9a8d4" : delayed || warn ? "#fca5a5" : sj.trackingStep === 1 ? "#93c5fd" : "#e2e8f0"}`, boxShadow: returning ? "inset 4px 0 0 #db2777" : delayed || warn ? "inset 4px 0 0 #ef4444" : "none" }}>
      <div className="flex items-center justify-between gap-2">
        <DirectionTag direction={sj.direction} />
        <StatusChip value={sj.status} />
      </div>
      <div>
        <p className="text-base font-bold flex items-center gap-2" style={{ color: "#1e293b" }}>
          {sj.sjNo}
          {fm && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: fm.bg, color: fm.color }}>{fm.short}</span>}
        </p>
        <p className="text-xs flex items-center gap-1" style={{ color: "#64748b" }}><Package size={12} /> {t.skus} SKU · {t.ordered} cartons · {sj.vehicle ? `${sj.vehicle.type} ${sj.vehicle.plate}` : sj.vehiclePlate || "—"}</p>
      </div>
      <div className="flex items-center gap-1.5 text-xs min-w-0" style={{ color: "#475569" }}>
        <MapPin size={13} className="shrink-0" style={{ color: "#94a3b8" }} />
        <span className="truncate">{sj.origin?.name}</span>
        <ArrowRight size={12} className="shrink-0" style={{ color: "#94a3b8" }} />
        <span className="truncate font-semibold">{stop?.destination?.name}</span>
        {sj.stops.length > 1 && <span className="shrink-0 text-[10px] font-bold px-1.5 rounded" style={{ background: "#e0f2fe", color: "#0369a1" }}>{sj.stops.length} stops</span>}
      </div>
      <div className="mt-auto">
        <div className="flex gap-0.5 mb-1.5">
          {STEPS.map((s) => <div key={s.no} className="h-1.5 flex-1 rounded-full" style={{ background: s.no <= sj.trackingStep ? color : "#e2e8f0" }} />)}
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold" style={{ color: returning ? "#db2777" : needsDelayReason(sj) ? "#ef4444" : sj.trackingStep === 1 ? "#2563eb" : "#475569" }}>
            {returning ? "Bring the goods back" : needsDelayReason(sj) ? "Explain the delay" : sj.trackingStep === 1 ? "Tap to check & accept" : sj.trackingStep >= LAST_STEP ? `Fulfillment ${fmtPct(t.pct)}` : stepLabel(sj.trackingStep)}
          </span>
          {!returning && (
            <span className="font-semibold" style={{ color: warn ? "#ef4444" : "#94a3b8" }}>
              ETA {fmtDayShort(stop?.eta)}{late ? ` · cancels ${fmtDayShort(cutoffOf(sj))}` : ""}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// Daftar SKU per tujuan (dipakai di detail)
function ItemsList({ sj }) {
  return (
    <div className="flex flex-col gap-3">
      {sj.stops.map((s, i) => {
        const items = sj.items.filter((x) => x.stopId === s.id);
        return (
          <div key={s.id} className="rounded-xl overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
            <div className="px-3 py-2 flex items-center justify-between text-xs" style={{ background: "#f8fafc" }}>
              <span className="font-bold" style={{ color: "#475569" }}>{sj.stops.length > 1 ? `Stop ${i + 1} · ` : ""}{s.destination?.name}</span>
              <span className="font-semibold" style={{ color: s.status === "done" ? "#059669" : s.status === "arrived" ? "#2563eb" : s.status === "cancelled" ? "#db2777" : "#94a3b8" }}>
                {s.status === "done" ? "Done" : s.status === "arrived" ? "Arrived" : s.status === "cancelled" ? (sj.status === "Returning" ? "Cancelled — bring back" : "Cancelled") : `ETA ${fmtDayShort(s.eta)}`}
              </span>
            </div>
            {items.map((it) => (
              <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-sm" style={{ borderTop: "1px solid #f1f5f9" }}>
                <span className="min-w-0 truncate" style={{ color: "#1e293b" }}>{it.product?.name}</span>
                <span className="shrink-0 text-xs text-right" style={{ color: "#64748b" }}>
                  <strong style={{ color: "#1e293b" }}>{it.qtyOrder}</strong> ctn
                  {it.qtyLoaded != null && it.qtyLoaded !== it.qtyOrder && <span style={{ color: "#d97706" }}> · loaded {it.qtyLoaded}</span>}
                  {it.qtyReceived != null && <span style={{ color: "#059669" }}> · rcv {it.qtyReceived}</span>}
                  {it.qtyShort > 0 && <span style={{ color: "#d97706" }}> · short {it.qtyShort}</span>}
                  {it.qtyDamaged > 0 && <span style={{ color: "#dc2626" }}> · dmg {it.qtyDamaged}</span>}
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ── Detail 1 SJ ─────────────────────────────────────────────────────────────
function SJDetail({ sj, onClose, onNext, onIssue, onDelay, onReturn, onFm, history }) {
  const next = sj.trackingStep + 1;
  const stop = currentStop(sj);
  const t = sjTotals(sj);
  const lastIssue = lastLog(sj, "issue");
  const lastFm = lastLog(sj, "fm");
  const fm = FM_STATUS[sj.fmStatus];
  const lateStop = lateStopOf(sj);
  const mustExplain = needsDelayReason(sj);
  const lastReason = lastLog(sj, "lateReason");
  const returning = sj.status === "Returning";
  const backTo = sj.direction === "inbound" ? "factory" : "warehouse";
  const canFm = sj.fmStatus === "none" || sj.fmStatus === "rejected";
  const action = next === 6 ? `Check In at ${stop?.destination?.name}` : next === 7 ? `Unload & Inspect at ${stop?.destination?.name}` : NEXT_ACTION[next];

  return (
    <Sheet title={sj.sjNo} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DirectionTag direction={sj.direction} />
            <p className="text-sm mt-1" style={{ color: "#475569" }}>
              <strong style={{ color: "#1e293b" }}>{t.skus} SKU · {t.ordered} cartons</strong> · {sj.vehicle ? `${sj.vehicle.type} ${sj.vehicle.plate}` : sj.vehiclePlate || "no truck"} · departs {fmtDay(sj.departDate)}
            </p>
          </div>
          <StatusChip value={sj.status} />
        </div>

        <StepProgress step={sj.trackingStep} cancelled={sj.status === "Cancelled"} />

        {/* Batal otomatis: hari ke-10 belum check in → barang dibawa balik */}
        {returning && !history && (
          <div className="flex flex-col gap-3 p-3 rounded-xl text-sm" style={{ background: "#fdf2f8", color: "#9d174d", border: "1px solid #fbcfe8" }}>
            <span className="flex gap-2">
              <Undo2 size={16} className="shrink-0 mt-0.5" />
              <span><strong>Auto-cancelled.</strong> It's been 10 days since departure and the goods weren't delivered.
                Bring them back to the {backTo}, then tap the button below.</span>
            </span>
            <button onClick={() => onReturn(sj)} className="w-full py-3.5 rounded-xl text-base font-bold text-white flex items-center justify-center gap-2" style={{ background: "#db2777" }}>
              <Undo2 size={18} /> Returned to {backTo}
            </button>
          </div>
        )}

        {/* Lewat ETA: alasan wajib, batal otomatis kalau belum check in sampai batas */}
        {lateStop && !history && (
          <div className="flex gap-2 p-3 rounded-xl text-sm" style={{ background: "#fef2f2", color: "#b91c1c" }}>
            <CalendarClock size={16} className="shrink-0 mt-0.5" />
            <span>
              <strong>Past ETA ({fmtDay(lateStop.eta)}).</strong>{" "}
              {mustExplain ? "Explain the delay to continue." : <>Delay explained: <em>{lastReason?.note?.split(": ").slice(1).join(": ") || lastReason?.note}</em></>}
              <span className="block text-xs mt-0.5">Not checked in by <strong>{fmtDay(cutoffOf(sj))}</strong> → this SJ is cancelled automatically.</span>
            </span>
          </div>
        )}

        {sj.status === "Delayed" && lastIssue && (
          <div className="flex gap-2 p-3 rounded-xl text-sm" style={{ background: "#fef2f2", color: "#b91c1c" }}>
            <AlertTriangle size={16} className="shrink-0 mt-0.5" /><span><strong>Issue reported:</strong> {lastIssue.note}</span>
          </div>
        )}

        {fm && (
          <div className="flex gap-2 p-3 rounded-xl text-sm" style={{ background: fm.bg, color: fm.color }}>
            <ShieldAlert size={16} className="shrink-0 mt-0.5" />
            <span>
              <strong>{fm.label}</strong>{sj.fmStatus === "requested" ? " — waiting for the admin." : sj.fmStatus === "approved" ? " — this delay won't count against your KPI." : ""}
              <span className="block text-xs mt-0.5" style={{ opacity: 0.85 }}>{sj.fmReason}{sj.fmStatus === "rejected" && lastFm?.note ? ` · Admin: ${lastFm.note}` : ""}</span>
            </span>
          </div>
        )}

        {!history && isRunningSJ(sj) && next < LAST_STEP && (
          <div className="flex flex-col gap-2">
            {mustExplain ? (
              <button onClick={() => onDelay(sj)} className="w-full py-3.5 rounded-xl text-base font-bold text-white flex items-center justify-center gap-2 active:scale-[0.99]"
                style={{ background: "#dc2626" }}>
                <CalendarClock size={18} /> Explain the delay first
              </button>
            ) : (
              <button onClick={() => onNext(sj)} className="w-full py-3.5 rounded-xl text-base font-bold text-white flex items-center justify-center gap-2 active:scale-[0.99]"
                style={{ background: next === 2 ? "#16a34a" : "#2563eb" }}>
                {next === 2 ? <ClipboardCheck size={18} /> : <Truck size={18} />} {action}
              </button>
            )}
            {sj.trackingStep >= 2 && (
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => onIssue(sj)} className="py-2.5 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-1"
                  style={{ color: "#ef4444", background: "white", border: "1px solid #fecaca" }}>
                  <AlertTriangle size={16} /> Report Issue
                </button>
                <button onClick={() => onDelay(sj)} disabled={!lateStop} className="py-2.5 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-1 disabled:opacity-40"
                  style={{ color: "#b45309", background: "white", border: "1px solid #fde68a" }} title={lateStop ? "" : "Only after the ETA has passed"}>
                  <CalendarClock size={16} /> Late Reason
                </button>
                <button onClick={() => onFm(sj)} disabled={!canFm} className="py-2.5 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-1 disabled:opacity-40"
                  style={{ color: "#6d28d9", background: "white", border: "1px solid #ddd6fe" }}>
                  <ShieldAlert size={16} /> Force Majeure
                </button>
              </div>
            )}
          </div>
        )}

        {/* Rute */}
        <div className="flex flex-col gap-3 p-3 rounded-xl" style={{ border: "1px solid #f1f5f9" }}>
          <Place label="Pick up from" loc={sj.origin} highlight={!history && sj.trackingStep < 5} />
          {sj.stops.map((s, i) => (
            <Place key={s.id} label={sj.stops.length > 1 ? `Stop ${i + 1}` : "Deliver to"} loc={s.destination}
              highlight={!history && sj.trackingStep >= 5 && stop?.id === s.id}
              extra={(
                <p className="text-xs font-semibold" style={{ color: s.status === "done" ? "#059669" : s.status === "cancelled" ? "#db2777" : lateStop?.id === s.id ? "#ef4444" : "#64748b" }}>
                  {s.status === "done" ? `Done · received by ${s.receivedBy}` : s.status === "cancelled" ? (sj.status === "Returning" ? "Cancelled — goods go back" : "Cancelled") : `ETA ${fmtDay(s.eta)}${lateStop?.id === s.id ? " · late" : ""}`}
                </p>
              )} />
          ))}
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#64748b" }}>SKU in this SJ</p>
          <ItemsList sj={sj} />
        </div>

        {sj.trackingStep >= LAST_STEP && (
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl p-3" style={{ background: "#f0fdf4" }}>
              <p className="text-[11px] font-bold uppercase" style={{ color: "#16a34a" }}>Fulfillment</p>
              <p className="text-lg font-bold" style={{ color: "#15803d" }}>{fmtPct(t.pct)}</p>
            </div>
            <div className="rounded-xl p-3" style={{ background: t.short ? "#fff7ed" : "#f8fafc" }}>
              <p className="text-[11px] font-bold uppercase" style={{ color: "#c2410c" }}>Short</p>
              <p className="text-lg font-bold" style={{ color: "#c2410c" }}>{t.short}</p>
            </div>
            <div className="rounded-xl p-3" style={{ background: sj.penalty ? "#fef2f2" : "#f8fafc" }}>
              <p className="text-[11px] font-bold uppercase" style={{ color: "#dc2626" }}>Penalty</p>
              <p className="text-lg font-bold" style={{ color: "#dc2626" }}>{sj.penalty ? fmtRp(sj.penalty) : "—"}</p>
            </div>
          </div>
        )}

        <PhotoGallery logs={sj.logs} />
        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#64748b" }}>Timeline</p>
          <Timeline logs={sj.logs} />
        </div>
      </div>
    </Sheet>
  );
}

// ── Form tiap tahap ─────────────────────────────────────────────────────────
function StepForm({ sj, onCancel, onDone }) {
  const next = sj.trackingStep + 1;
  const stop = currentStop(sj);
  const stopItems = sj.items.filter((x) => x.stopId === stop?.id);
  const [loaded, setLoaded] = useState(() => Object.fromEntries(sj.items.map((x) => [x.id, String(x.qtyLoaded ?? x.qtyOrder)])));
  const [lost, setLost] = useState(() => Object.fromEntries(stopItems.map((x) => [x.id, { short: "0", damaged: "0" }])));
  const [checkerName, setCheckerName] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [gps, setGps] = useState(next === 6 ? "loading" : null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (next !== 6) return;
    getGps().then((g) => setGps(g || "none"));
  }, [next]);

  const lossTotal = Object.values(lost).reduce((a, v) => a + (parseInt(v.short) || 0) + (parseInt(v.damaged) || 0), 0);

  const submit = async () => {
    setError("");
    const body = { step: next, note, photos };
    if (next === 3) {
      for (const x of sj.items) {
        const q = parseInt(loaded[x.id]);
        if (isNaN(q) || q < 0) return setError(`Fill in the loaded qty of ${x.product?.name}`);
        if (q > x.qtyOrder) return setError(`${x.product?.name}: can't load more than the SJ (${x.qtyOrder})`);
      }
      body.items = sj.items.map((x) => ({ id: x.id, qtyLoaded: parseInt(loaded[x.id]) }));
    }
    if (next === 4) {
      if (!checkerName.trim()) return setError("Fill in the name of the officer who checked with you");
      body.checkerName = checkerName.trim();
    }
    if (next === 6 && gps && typeof gps === "object") Object.assign(body, gps);
    if (next === 7) {
      for (const x of stopItems) {
        const sh = parseInt(lost[x.id].short) || 0;
        const dm = parseInt(lost[x.id].damaged) || 0;
        if (sh < 0 || dm < 0) return setError("Quantities can't be negative");
        if (sh + dm > (x.qtyLoaded ?? x.qtyOrder)) return setError(`${x.product?.name}: short + damaged exceeds the loaded qty`);
      }
      if (!receivedBy.trim()) return setError("Fill in the receiver's name");
      if (lossTotal > 0 && !note.trim()) return setError("Some goods are short / damaged — add a note");
      body.receivedBy = receivedBy.trim();
      body.items = stopItems.map((x) => ({ id: x.id, qtyShort: parseInt(lost[x.id].short) || 0, qtyDamaged: parseInt(lost[x.id].damaged) || 0 }));
    }
    setSaving(true);
    const res = await advanceStep(sj.id, body);
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  const title = next === 6 ? `Check In — ${stop?.destination?.name}` : next === 7 ? `Unload & Inspect — ${stop?.destination?.name}` : NEXT_ACTION[next];

  return (
    <Sheet title={title} onClose={onCancel} wide={next === 3 || next === 4 || next === 7}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "#64748b" }}><strong style={{ color: "#1e293b" }}>{sj.sjNo}</strong> · step {next} of {LAST_STEP}</p>

        {next === 2 && (
          <>
            <div className="rounded-xl p-3 text-sm" style={{ background: "#eff6ff", color: "#1e40af" }}>
              Check that this SJ is yours and the {sj.items.length} SKU below match the paper SJ you hold.
            </div>
            <ItemsList sj={sj} />
          </>
        )}

        {next === 3 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span style={lbl}>Cartons loaded per SKU</span>
              <button type="button" onClick={() => setLoaded(Object.fromEntries(sj.items.map((x) => [x.id, String(x.qtyOrder)])))}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg" style={{ background: "#ecfdf5", color: "#047857" }}>All match SJ</button>
            </div>
            {sj.items.map((x) => {
              const diff = parseInt(loaded[x.id]) !== x.qtyOrder;
              return (
                <div key={x.id} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: diff ? "#fffbeb" : "#f8fafc", border: `1px solid ${diff ? "#fcd34d" : "#f1f5f9"}` }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate" style={{ color: "#1e293b" }}>{x.product?.name}</p>
                    <p className="text-[11px]" style={{ color: "#94a3b8" }}>SJ: {x.qtyOrder} ctn</p>
                  </div>
                  <input type="number" inputMode="numeric" min="0" max={x.qtyOrder} value={loaded[x.id]} onChange={(e) => setLoaded((l) => ({ ...l, [x.id]: e.target.value }))} style={numInp} />
                </div>
              );
            })}
            {sj.direction === "outbound" && <p className="text-xs" style={{ color: "#0e7490" }}>Stock leaves the warehouse when you start the trip (FEFO — nearest expiry first).</p>}
          </div>
        )}

        {next === 4 && (
          <>
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
              <div className="px-3 py-2 text-xs font-bold flex justify-between" style={{ background: "#f8fafc", color: "#475569" }}>
                <span>{sj.items.length} SKU</span><span>SJ / loaded</span>
              </div>
              {sj.items.map((x) => {
                const diff = (x.qtyLoaded ?? x.qtyOrder) !== x.qtyOrder;
                return (
                  <div key={x.id} className="px-3 py-2 flex justify-between gap-2 text-sm" style={{ borderTop: "1px solid #f1f5f9", background: diff ? "#fffbeb" : "white" }}>
                    <span className="truncate" style={{ color: "#1e293b" }}>{x.product?.name}</span>
                    <span className="shrink-0 font-semibold" style={{ color: diff ? "#b45309" : "#059669" }}>{x.qtyOrder} / {x.qtyLoaded ?? x.qtyOrder}</span>
                  </div>
                );
              })}
            </div>
            <p className="text-sm font-semibold" style={{ color: sj.items.some((x) => (x.qtyLoaded ?? x.qtyOrder) !== x.qtyOrder) ? "#b45309" : "#059669" }}>
              {sj.items.some((x) => (x.qtyLoaded ?? x.qtyOrder) !== x.qtyOrder) ? "Some SKU differ from the SJ — they are recorded." : "All SKU match the SJ ✓"}
            </p>
            <div>
              <label style={lbl}>Checked together with (officer name)</label>
              <input value={checkerName} onChange={(e) => setCheckerName(e.target.value)} placeholder="e.g. Kepala Gudang" maxLength={100} style={inp} />
            </div>
          </>
        )}

        {next === 5 && (
          <p className="text-sm" style={{ color: "#475569" }}>
            {sj.trackingStep === 4 ? <>Leaving <strong>{sj.origin?.name}</strong>. </> : null}
            {sj.direction === "outbound" && sj.trackingStep === 4 && <span style={{ color: "#0e7490" }}>The loaded cartons are taken out of the warehouse stock now. </span>}
          </p>
        )}

        {next === 6 && (
          <div className="rounded-xl p-3 text-sm flex items-center gap-2"
            style={gps === "loading" ? { background: "#f1f5f9", color: "#64748b" } : gps === "none" ? { background: "#fffbeb", color: "#b45309" } : { background: "#eff6ff", color: "#1d4ed8" }}>
            <MapPin size={15} />
            {gps === "loading" ? "Getting your location..." : gps === "none" ? "Location not available (allow location access). You can still check in." : `Location captured (±${gps.accuracy} m)`}
          </div>
        )}

        {next === 7 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs" style={{ color: "#64748b" }}>Everything is counted as received. Only fill in what is <strong>short</strong> (missing — your responsibility) or <strong>damaged</strong> (broken — lose sales).</p>
            {stopItems.map((x) => {
              const l = lost[x.id];
              const ld = x.qtyLoaded ?? x.qtyOrder;
              const rc = ld - (parseInt(l.short) || 0) - (parseInt(l.damaged) || 0);
              const bad = rc < ld;
              return (
                <div key={x.id} className="rounded-xl px-3 py-2 flex flex-col gap-2" style={{ background: bad ? "#fff7ed" : "#f8fafc", border: `1px solid ${bad ? "#fdba74" : "#f1f5f9"}` }}>
                  <div className="flex justify-between gap-2">
                    <span className="text-sm truncate" style={{ color: "#1e293b" }}>{x.product?.name}</span>
                    <span className="text-xs shrink-0" style={{ color: "#64748b" }}>loaded {ld}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5" style={{ color: "#c2410c" }}>Short
                      <input type="number" inputMode="numeric" min="0" value={l.short} onChange={(e) => setLost((o) => ({ ...o, [x.id]: { ...o[x.id], short: e.target.value } }))} style={numInp} />
                    </label>
                    <label className="flex items-center gap-1.5" style={{ color: "#dc2626" }}>Damaged
                      <input type="number" inputMode="numeric" min="0" value={l.damaged} onChange={(e) => setLost((o) => ({ ...o, [x.id]: { ...o[x.id], damaged: e.target.value } }))} style={numInp} />
                    </label>
                    <span className="ml-auto font-bold" style={{ color: bad ? "#c2410c" : "#059669" }}>= {rc} received</span>
                  </div>
                </div>
              );
            })}
            <div>
              <label style={lbl}>Receiver's name (required)</label>
              <input value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} maxLength={100}
                placeholder={stop?.destination?.pic ? `e.g. ${stop.destination.pic}` : "Who received the goods?"} style={inp} />
            </div>
            {sj.stops.filter((s) => s.status !== "done").length > 1 && (
              <p className="text-xs" style={{ color: "#2563eb" }}>After this, continue to the next stop.</p>
            )}
          </div>
        )}

        <PhotoPicker value={photos} onChange={setPhotos}
          label={next === 3 ? "Photo of loaded truck" : next === 4 ? "Photo of the signed SJ" : next === 7 ? "Photo of goods & signed SJ" : "Photos (optional)"} />

        <div>
          <label style={lbl}>Note {next === 7 && lossTotal > 0 ? "(required)" : "(optional)"}</label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500}
            placeholder={next === 7 ? "e.g. 2 cartons dented" : "Anything the admin should know"} style={{ ...inp, resize: "vertical" }} />
        </div>

        {error && <p className="text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}

        <button onClick={submit} disabled={saving || gps === "loading"} className="w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-50"
          style={{ background: next === 2 ? "#16a34a" : "#2563eb" }}>
          {saving ? "Saving..." : next === 2 ? "Yes, this is my SJ — Accept" : `Confirm: ${title}`}
        </button>
      </div>
    </Sheet>
  );
}

function IssueForm({ sj, onCancel, onDone }) {
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!note.trim()) return setError("Describe the issue");
    setSaving(true);
    const gps = await getGps(5000);
    const res = await reportIssue(sj.id, { note: note.trim(), photos, ...(gps || {}) });
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  return (
    <Sheet title="Report Issue" onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "#64748b" }}>
          {sj.sjNo} becomes <strong style={{ color: "#ef4444" }}>Delayed</strong> and the admin sees your note. You can still continue the next steps.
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

// Alasan telat (wajib setelah lewat ETA, sebelum bisa lanjut)
function DelayForm({ sj, onCancel, onDone }) {
  const stop = lateStopOf(sj);
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!note.trim()) return setError("Tell the admin why you're late");
    setSaving(true);
    const gps = await getGps(5000);
    const res = await explainDelay(sj.id, { note: note.trim(), photos, ...(gps || {}) });
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  return (
    <Sheet title="Late Reason" onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <div className="p-3 rounded-xl text-sm" style={{ background: "#fef2f2", color: "#991b1b" }}>
          <p className="font-semibold">{stop?.destination?.name}</p>
          <p className="text-xs mt-0.5">ETA was <strong>{fmtDay(stop?.eta)}</strong>. The delay counts against your on-time KPI unless the admin approves a force majeure.</p>
          <p className="text-xs mt-1">Not checked in by <strong>{fmtDay(cutoffOf(sj))}</strong> → the SJ is cancelled automatically and the goods go back.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {DELAY_PRESETS.map((p) => (
            <button key={p} onClick={() => { setNote(p); setError(""); }} className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={note === p ? { background: "#dc2626", color: "white" } : { background: "#f8fafc", color: "#475569", border: "1px solid #e2e8f0" }}>{p}</button>
          ))}
        </div>
        <textarea value={note} onChange={(e) => { setNote(e.target.value); setError(""); }} rows={3} maxLength={400} placeholder="Why are you late? Where are you now?" style={{ ...inp, resize: "vertical" }} />
        <PhotoPicker value={photos} onChange={setPhotos} label="Photo (optional)" />
        {error && <p className="text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
        <button onClick={submit} disabled={saving} className="w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-50" style={{ background: "#dc2626" }}>
          {saving ? "Saving..." : "Send & Continue"}
        </button>
      </div>
    </Sheet>
  );
}

// SJ batal otomatis: konfirmasi barang sudah kembali → stok Sell Out masuk lagi, driver & truk bebas
function ReturnForm({ sj, onCancel, onDone }) {
  const backTo = sj.direction === "inbound" ? "factory" : "warehouse";
  const back = sj.items.filter((x) => x.status === "Cancelled");
  const cartons = back.reduce((a, x) => a + (x.qtyLoaded ?? x.qtyOrder), 0);
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    const gps = await getGps(5000);
    const res = await returnSJ(sj.id, { note: note.trim(), photos, ...(gps || {}) });
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  return (
    <Sheet title={`Returned to ${backTo}`} onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "#64748b" }}>
          Confirm that <strong style={{ color: "#1e293b" }}>{back.length} SKU · {cartons} cartons</strong> are back at the {backTo}.
          {sj.direction === "outbound" ? " They go back into warehouse stock." : ""} You and the truck are free again after this.
        </p>
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #f1f5f9" }}>
          {back.map((it) => (
            <div key={it.id} className="px-3 py-2 flex justify-between text-sm" style={{ borderTop: "1px solid #f1f5f9" }}>
              <span className="truncate" style={{ color: "#1e293b" }}>{it.product?.name}</span>
              <strong style={{ color: "#1e293b" }}>{it.qtyLoaded ?? it.qtyOrder} ctn</strong>
            </div>
          ))}
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes (optional), e.g. received by the warehouse head" maxLength={300} style={inp} />
        <PhotoPicker value={photos} onChange={setPhotos} label="Photo of the goods (optional)" />
        {error && <p className="text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
        <button onClick={submit} disabled={saving} className="w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-50" style={{ background: "#db2777" }}>
          {saving ? "Saving..." : `Goods are back at the ${backTo}`}
        </button>
      </div>
    </Sheet>
  );
}

// Ajukan force majeure ke admin
function FmForm({ sj, onCancel, onDone }) {
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!note.trim()) return setError("Describe what happened");
    setSaving(true);
    const gps = await getGps(5000);
    const res = await requestFM(sj.id, { note: note.trim(), photos, ...(gps || {}) });
    setSaving(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };

  return (
    <Sheet title="Request Force Majeure" onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "#64748b" }}>
          Only for events outside your control (flood, landslide, road closed by police, disaster). If the admin <strong style={{ color: "#6d28d9" }}>approves</strong>,
          the delay of {sj.sjNo} won't count against your on-time KPI. Normal traffic or a breakdown is not force majeure — use <em>Change ETA</em>.
        </p>
        {sj.fmStatus === "rejected" && <p className="text-xs font-semibold" style={{ color: "#475569" }}>Your previous request was rejected. You can send a new one with more details.</p>}
        <div className="flex flex-wrap gap-2">
          {FM_PRESETS.map((p) => (
            <button key={p} onClick={() => { setNote(p); setError(""); }} className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={note === p ? { background: "#7c3aed", color: "white" } : { background: "#f5f3ff", color: "#6d28d9" }}>{p}</button>
          ))}
        </div>
        <textarea value={note} onChange={(e) => { setNote(e.target.value); setError(""); }} rows={3} maxLength={500}
          placeholder="Where and what happened?" style={{ ...inp, resize: "vertical" }} />
        <PhotoPicker value={photos} onChange={setPhotos} label="Photo as proof (strongly recommended)" />
        {error && <p className="text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
        <button onClick={submit} disabled={saving} className="w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-50" style={{ background: "#7c3aed" }}>
          {saving ? "Sending..." : "Send to Admin"}
        </button>
      </div>
    </Sheet>
  );
}

// KPI driver sendiri (tab History)
function KpiCard({ kpi }) {
  if (!kpi) return null;
  const cell = (label, value, sub, color = "#1e293b") => (
    <div className="rounded-xl p-3" style={{ background: "#f8fafc" }}>
      <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "#64748b" }}>{label}</p>
      <p className="text-lg font-bold" style={{ color }}>{value}</p>
      {sub && <p className="text-[11px]" style={{ color: "#94a3b8" }}>{sub}</p>}
    </div>
  );
  const ot = kpi.onTimePct;
  return (
    <section className="bg-white rounded-2xl p-4 flex flex-col gap-3" style={{ border: "1px solid #e2e8f0" }}>
      <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: "#1e293b" }}><Gauge size={15} /> My KPI <span className="font-normal text-xs" style={{ color: "#94a3b8" }}>· last {kpi.days} days</span></h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {cell("On time", fmtPct(ot), `${kpi.onTime} of ${kpi.onTime + kpi.late} trips${kpi.fmExcused ? ` · ${kpi.fmExcused} FM excused` : ""}`, ot == null ? "#1e293b" : ot >= 90 ? "#059669" : ot >= 75 ? "#d97706" : "#dc2626")}
        {cell("Fulfillment", fmtPctFloor(kpi.fulfillmentPct), `${kpi.received.toLocaleString("id-ID")} of ${kpi.ordered.toLocaleString("id-ID")} cartons`)}
        {cell("Short / damaged", `${kpi.short} / ${kpi.damaged}`, "cartons", kpi.short || kpi.damaged ? "#c2410c" : "#1e293b")}
        {cell("Penalty", kpi.penalty ? fmtRp(kpi.penalty) : "—", kpi.penaltyCount ? `${kpi.penaltyCount} SJ over Rp1M loss` : "no penalty", kpi.penalty ? "#dc2626" : "#1e293b")}
      </div>
    </section>
  );
}

// Kelompok kartu SJ (Waiting for you / In progress / History)
function Section({ icon, title, hint, list, onOpen, total, footer }) {
  const Icon = icon;
  if (!list.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-bold flex items-center gap-1.5" style={{ color: "#1e293b" }}><Icon size={15} /> {title} <span style={{ color: "#94a3b8" }}>({total > list.length ? `${list.length} of ${total}` : list.length})</span></h2>
        {hint && <p className="text-xs" style={{ color: "#64748b" }}>{hint}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((x) => <SJCard key={x.id} sj={x} onOpen={onOpen} />)}
      </div>
      {footer}
    </section>
  );
}

const HISTORY_PAGE = 30; // History dimuat per 30 SJ (terbaru selesai di atas)

// ── Halaman ─────────────────────────────────────────────────────────────────
export default function Driver() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [tab, setTab] = useState("active");
  const [active, setActive] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE); // "Load more" menambah 30
  const limitRef = useRef(HISTORY_PAGE); // dipakai refresh otomatis tiap 30 detik
  const [loading, setLoading] = useState(true);
  const [stepSJ, setStepSJ] = useState(null);
  const [issueSJ, setIssueSJ] = useState(null);
  const [delaySJ, setDelaySJ] = useState(null);
  const [returnTarget, setReturnTarget] = useState(null);
  const [fmSJ, setFmSJ] = useState(null);
  const [kpi, setKpi] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [toast, setToast] = useState(null);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    const [a, h, k] = await Promise.all([getMySJ("active"), getMySJ("history", limitRef.current), getMyKpi(90)]);
    if (a.success) setActive(a.data);
    if (h.success) { setHistory(h.data); setHistoryTotal(h.total ?? h.data.length); }
    if (k.success) setKpi(k.data);
    if (!a.success && !silent) setToast({ message: a.message, type: "error" });
    if (!silent) setLoading(false);
  };
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(true); }, 30000);
    return () => clearInterval(timer);
  }, []);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMore = async () => {
    const next = historyLimit + HISTORY_PAGE;
    setLoadingMore(true);
    const h = await getMySJ("history", next);
    if (h.success) { setHistory(h.data); setHistoryTotal(h.total ?? h.data.length); }
    limitRef.current = next;
    setHistoryLimit(next);
    setLoadingMore(false);
  };

  // Live Map: selama truk di jalan (On the Way / Returning) HP mengirim lokasi ke admin tiap 10 menit.
  // Hanya berjalan selama halaman ini terbuka (aplikasi web) — admin melihat "lokasi terakhir … lalu" kalau terputus.
  const movingId = active.find(isMovingSJ)?.id || null;
  const [share, setShare] = useState(null); // { ok, at }
  useEffect(() => {
    if (!movingId) return undefined;
    let alive = true;
    const send = async () => {
      const g = await getGps(15000);
      if (!alive) return;
      const r = g ? await sendPosition(movingId, g) : { success: false };
      if (alive) setShare({ ok: !!r.success, at: new Date() });
    };
    send();
    const timer = setInterval(send, POSITION_EVERY_MIN * 60000);
    return () => { alive = false; clearInterval(timer); };
  }, [movingId]);

  const done = (message) => {
    setStepSJ(null); setIssueSJ(null); setDelaySJ(null); setReturnTarget(null); setFmSJ(null);
    setToast({ message, type: "success" });
    load();
  };

  const logout = () => { clearSession(); navigate("/login"); };
  const waiting = active.filter((x) => x.trackingStep === 1);
  const running = active.filter((x) => x.trackingStep > 1);
  const openSJ = active.find((t) => t.id === openId) || history.find((t) => t.id === openId);
  const openIsHistory = !!openSJ && !active.some((t) => t.id === openId);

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

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold" style={{ color: "#1e293b" }}>Hi, {user.name || user.username || "Driver"}</h1>
            <p className="text-xs" style={{ color: "#64748b" }}>
              {running.length ? `1 surat jalan in progress` : "No surat jalan in progress"}{waiting.length ? ` · ${waiting.length} waiting for you` : ""}
            </p>
          </div>
          <button onClick={() => load()} disabled={loading} className="p-2.5 rounded-xl bg-white disabled:opacity-50" style={{ border: "1px solid #e2e8f0", color: "#475569" }} title="Refresh">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white w-full sm:max-w-sm" style={{ border: "1px solid #e2e8f0" }}>
          {[
            { key: "active", label: "My SJ", icon: ClipboardList, n: active.length },
            { key: "history", label: "History", icon: HistoryIcon, n: historyTotal },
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

        {tab === "active" && movingId && (
          <div className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs"
            style={share && !share.ok ? { background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" } : { background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1d4ed8" }}>
            <Radio size={16} className={share?.ok ? "animate-pulse" : ""} />
            <span className="flex-1">
              {share && !share.ok
                ? <>Can't read your GPS — turn on location for this browser. The admin sees your last known location.</>
                : <>Your location is shared with the admin every {POSITION_EVERY_MIN} min while you're on the road. Keep this page open.</>}
            </span>
            {share?.ok && <span className="whitespace-nowrap font-semibold">sent {share.at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>}
          </div>
        )}

        {tab === "active" && (
          <>
            <Section icon={Truck} title="In progress" list={running} onOpen={(x) => setOpenId(x.id)} />
            <Section icon={Inbox} title="Waiting for you" hint="Open a surat jalan, check its SKU, then accept it. You can run one SJ at a time." list={waiting} onOpen={(x) => setOpenId(x.id)} />
          </>
        )}
        {tab === "history" && <KpiCard kpi={kpi} />}
        {tab === "history" && <Section icon={HistoryIcon} title="Finished & cancelled" list={history} total={historyTotal} onOpen={(x) => setOpenId(x.id)}
          footer={history.length < historyTotal && (
            <button onClick={loadMore} disabled={loadingMore} className="self-center px-5 py-2.5 rounded-xl text-sm font-semibold bg-white"
              style={{ border: "1px solid #e2e8f0", color: "#2563eb", opacity: loadingMore ? 0.6 : 1 }}>
              {loadingMore ? "Loading…" : `Load more (${historyTotal - history.length} older)`}
            </button>
          )} />}

        {!loading && (tab === "active" ? active : history).length === 0 && (
          <div className="bg-white rounded-2xl p-10 text-center" style={{ border: "1px solid #e2e8f0" }}>
            <div className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center" style={{ background: "#eff6ff" }}>
              <Truck size={26} style={{ color: "#2563eb" }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{tab === "active" ? "No surat jalan for you" : "No finished surat jalan yet"}</p>
            <p className="text-xs mt-1" style={{ color: "#94a3b8" }}>{tab === "active" ? "New surat jalan from the admin will appear here." : "Completed and cancelled SJ appear here."}</p>
          </div>
        )}
      </main>

      {openSJ && <SJDetail sj={openSJ} history={openIsHistory} onClose={() => setOpenId(null)} onNext={setStepSJ} onIssue={setIssueSJ} onDelay={setDelaySJ} onReturn={setReturnTarget} onFm={setFmSJ} />}
      {stepSJ && <StepForm sj={stepSJ} onCancel={() => setStepSJ(null)} onDone={done} />}
      {issueSJ && <IssueForm sj={issueSJ} onCancel={() => setIssueSJ(null)} onDone={done} />}
      {delaySJ && <DelayForm sj={delaySJ} onCancel={() => setDelaySJ(null)} onDone={done} />}
      {returnTarget && <ReturnForm sj={returnTarget} onCancel={() => setReturnTarget(null)} onDone={done} />}
      {fmSJ && <FmForm sj={fmSJ} onCancel={() => setFmSJ(null)} onDone={done} />}
      <Toast isOpen={!!toast} message={toast?.message} type={toast?.type} onClose={() => setToast(null)} duration={3500} />
    </div>
  );
}