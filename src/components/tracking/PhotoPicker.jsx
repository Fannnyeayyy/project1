/**
 * PhotoPicker.jsx
 * Ambil foto dari kamera / galeri HP (maks. 3), dikompres otomatis, tampil sebagai thumbnail.
 * value = array data URL, onChange(array baru).
 */
import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { compressImage } from "../../utils/imageCompress";

export default function PhotoPicker({ value = [], onChange, max = 3, label = "Photos" }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = ""; // supaya foto yang sama bisa dipilih lagi
    if (!files.length) return;
    setError("");
    const room = max - value.length;
    if (files.length > room) setError(`Max ${max} photos`);
    setBusy(true);
    try {
      const out = [];
      for (const f of files.slice(0, room)) out.push(await compressImage(f));
      onChange([...value, ...out]);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <div>
      <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        {label} <span style={{ fontWeight: 500, textTransform: "none" }}>({value.length}/{max})</span>
      </span>
      <div className="flex flex-wrap gap-2">
        {value.map((src, i) => (
          <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
            <img src={src} alt="" className="w-full h-full object-cover" />
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "rgba(15,23,42,0.7)", color: "white" }}>
              <X size={13} />
            </button>
          </div>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy}
            className="w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold disabled:opacity-50"
            style={{ border: "2px dashed #cbd5e1", color: "#64748b", background: "#f8fafc" }}>
            <Camera size={20} />
            {busy ? "Saving..." : "Add photo"}
          </button>
        )}
      </div>
      {/* capture="environment" → di HP langsung buka kamera belakang (tetap bisa pilih dari galeri) */}
      <input ref={inputRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={pick} />
      {error && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{error}</p>}
    </div>
  );
}
