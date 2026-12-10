/**
 * TrackingTimeline.jsx
 * Komponen Order Tracking yang dipakai halaman Driver & halaman Order Tracking:
 *   - StepProgress : bulatan 8 tahap surat jalan (Created → Done)
 *   - Timeline     : riwayat kejadian (tahap, lapor kendala, dibatalkan) + waktu & siapa, foto bukti, lokasi GPS
 *   - DirectionTag : label Sell In / Sell Out
 */
import { useState } from "react";
import { MapPin } from "lucide-react";
import { Lightbox } from "./PhotoGallery";
import { STEPS, DIRECTION, fmtDateTime, photoUrl, parsePhotos, mapsPoint, collectPhotos } from "../../constants/tracking";

export function StepProgress({ step, cancelled = false }) {
  const active = cancelled ? "#94a3b8" : "#2563eb";
  return (
    <div className="flex items-start">
      {STEPS.map((s, i) => {
        const done = s.no <= step;
        return (
          <div key={s.no} className="flex-1 flex flex-col items-center relative">
            {i > 0 && (
              <div className="absolute top-[9px] right-1/2 w-full h-[3px]" style={{ background: s.no <= step ? active : "#e2e8f0" }} />
            )}
            <div className="relative z-10 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold"
              style={done ? { background: active, color: "white" } : { background: "white", color: "#94a3b8", border: "2px solid #e2e8f0" }}>
              {s.no}
            </div>
            <span className="text-[10px] mt-1 text-center leading-tight"
              style={{ color: s.no === step ? "#1e293b" : "#94a3b8", fontWeight: s.no === step ? 700 : 500 }}>
              {s.short}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Timeline({ logs = [] }) {
  const [open, setOpen] = useState(null); // foto yang sedang dibuka besar
  const all = collectPhotos(logs);
  if (!logs.length) return <p className="text-xs" style={{ color: "#94a3b8" }}>No history yet.</p>;
  return (
    <>
    {open !== null && <Lightbox photos={all} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
    <ol className="flex flex-col gap-3">
      {logs.map((l) => {
        // merah = kendala / telat · ungu = force majeure · abu = batal · oranye = admin · biru = langkah biasa
        const issue = l.event === "issue" || l.event === "late" || l.event === "lateReason";
        const cancel = l.event === "cancel";
        const color = issue ? "#ef4444" : cancel ? "#6b7280" : l.event === "admin" ? "#d97706" : l.event === "eta" ? "#dc2626" : l.event === "fm" ? "#7c3aed" : "#2563eb";
        return (
          <li key={l.id} className="flex gap-3">
            <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: color }} />
            <div className="flex-1 min-w-0">
              <div className="flex justify-between gap-2">
                <span className="text-sm font-semibold" style={{ color: issue ? "#ef4444" : "#1e293b" }}>{l.label}</span>
                <span className="text-xs shrink-0" style={{ color: "#94a3b8" }}>{fmtDateTime(l.createdAt)}</span>
              </div>
              <p className="text-xs" style={{ color: "#64748b" }}>
                {l.username ? `by ${l.username}` : ""}
                {l.qty != null && ` · ${l.qty} cartons`}
              </p>
              {l.note && <p className="text-xs mt-0.5 italic" style={{ color: "#475569" }}>"{l.note}"</p>}
              {l.latitude != null && (
                <a href={mapsPoint(l.latitude, l.longitude)} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold mt-1" style={{ color: "#2563eb" }}>
                  <MapPin size={12} /> GPS location{l.accuracy ? ` (±${l.accuracy} m)` : ""}
                </a>
              )}
              {parsePhotos(l).length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {parsePhotos(l).map((p) => (
                    <button key={p} type="button" onClick={() => setOpen(all.findIndex((x) => x.src === photoUrl(p)))} title="View photo">
                      <img src={photoUrl(p)} alt="" className="w-14 h-14 rounded-lg object-cover" style={{ border: "1px solid #e2e8f0" }} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
    </>
  );
}

export function DirectionTag({ direction }) {
  const d = DIRECTION[direction] || DIRECTION.inbound;
  return (
    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap" style={{ background: d.bg, color: d.color }}>
      {d.arrow} {d.label}
    </span>
  );
}