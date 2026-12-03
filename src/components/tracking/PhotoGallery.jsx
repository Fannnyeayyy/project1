/**
 * PhotoGallery.jsx
 *   - PhotoGallery : kumpulan semua foto dari riwayat pengiriman (per tahap / lapor kendala) dalam bentuk grid
 *   - Lightbox     : lihat foto ukuran besar, geser kiri/kanan (tombol atau panah keyboard), Esc untuk tutup
 */
import { useEffect, useState } from "react";
import { X, ChevronLeft, ChevronRight, ExternalLink, ImageOff } from "lucide-react";
import { collectPhotos, fmtDateTime } from "../../constants/tracking";

export function Lightbox({ photos, index, onClose, onIndex }) {
  const photo = photos[index];
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      if (e.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, photos.length, onClose, onIndex]);
  if (!photo) return null;

  const nav = "absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-20";
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-4" style={{ background: "rgba(2,6,23,0.92)" }} onClick={onClose}>
      <div className="absolute top-4 right-4 flex gap-2" onClick={(e) => e.stopPropagation()}>
        <a href={photo.src} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.12)", color: "white" }} title="Open original">
          <ExternalLink size={17} />
        </a>
        <button onClick={onClose} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.12)", color: "white" }} title="Close">
          <X size={19} />
        </button>
      </div>

      <img src={photo.src} alt="" className="max-w-full max-h-[78vh] rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />

      <div className="mt-3 text-center" onClick={(e) => e.stopPropagation()}>
        <p className="text-sm font-semibold" style={{ color: photo.issue ? "#fca5a5" : "white" }}>{photo.label}</p>
        <p className="text-xs" style={{ color: "#94a3b8" }}>
          {fmtDateTime(photo.time)}{photo.by ? ` · by ${photo.by}` : ""} · {index + 1} / {photos.length}
        </p>
      </div>

      {photos.length > 1 && (
        <>
          <button className={`${nav} left-3`} style={{ background: "rgba(255,255,255,0.12)", color: "white" }} disabled={index === 0}
            onClick={(e) => { e.stopPropagation(); onIndex(index - 1); }}><ChevronLeft size={22} /></button>
          <button className={`${nav} right-3`} style={{ background: "rgba(255,255,255,0.12)", color: "white" }} disabled={index === photos.length - 1}
            onClick={(e) => { e.stopPropagation(); onIndex(index + 1); }}><ChevronRight size={22} /></button>
        </>
      )}
    </div>
  );
}

export default function PhotoGallery({ logs = [] }) {
  const photos = collectPhotos(logs);
  const [open, setOpen] = useState(null);

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#64748b" }}>
        Photos <span className="font-medium normal-case tracking-normal" style={{ color: "#94a3b8" }}>({photos.length})</span>
      </p>
      {photos.length === 0 ? (
        <div className="flex items-center gap-2 text-xs py-3 px-3 rounded-lg" style={{ background: "#f8fafc", color: "#94a3b8" }}>
          <ImageOff size={14} /> No photos uploaded by the driver yet
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {photos.map((p, i) => (
            <button key={p.src} onClick={() => setOpen(i)} className="text-left group">
              <div className="aspect-square rounded-lg overflow-hidden" style={{ border: `2px solid ${p.issue ? "#fecaca" : "#e2e8f0"}` }}>
                <img src={p.src} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
              </div>
              <p className="text-[11px] font-semibold mt-1 truncate" style={{ color: p.issue ? "#dc2626" : "#475569" }}>{p.label}</p>
              <p className="text-[10px] truncate" style={{ color: "#94a3b8" }}>{fmtDateTime(p.time)}</p>
            </button>
          ))}
        </div>
      )}
      {open !== null && <Lightbox photos={photos} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
    </div>
  );
}
