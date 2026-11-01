/**
 * FormHargaTahunan.jsx
 * Modal untuk mengatur harga per karton sebuah produk per tahun.
 *
 * Aturan pemakaian harga (dihitung di backend):
 *   - tahun yang punya harga          → pakai harga tahun itu
 *   - tahun yang belum diisi          → pakai harga tahun terakhir sebelumnya
 *   - sebelum tahun pertama yang diisi → pakai harga dasar produk
 */
import { useState, useEffect } from "react";
import { X, Plus, Trash2, AlertCircle, CalendarRange } from "lucide-react";
import api from "../services/api";

const THIS_YEAR = new Date().getFullYear();
const ic = (err) => ({ border: `1px solid ${err ? "#ef4444" : "#e2e8f0"}`, borderRadius: 8, padding: "8px 12px", fontSize: 14, color: "#1e293b", width: "100%", outline: "none", background: "white" });
const ls = { fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" };
const fmtRp = (val) => String(val ?? "").replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const parseRp = (val) => val.replace(/\D/g, "");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

// Persentase perubahan dibanding baris tahun sebelumnya
const changeLabel = (curr, prev) => {
  const c = Number(curr), p = Number(prev);
  if (!c || !p) return null;
  const pct = ((c - p) / p) * 100;
  if (Math.abs(pct) < 0.05) return { text: "tetap", color: "#64748b" };
  return { text: `${pct > 0 ? "▲ +" : "▼ "}${pct.toFixed(1)}%`, color: pct > 0 ? "#059669" : "#dc2626" };
};

function FormHargaTahunan({ isOpen, product, onClose, onSaved }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !product) return;
    setError("");
    setLoading(true);
    api.get(`/master-table/product/${product.id}/prices`)
      .then((res) => setRows((res.data.data || []).map((p) => ({ year: String(p.year), harga: String(Math.round(Number(p.hargaPerCarton))) }))))
      .catch((err) => setError(err.response?.data?.message || "Gagal mengambil harga"))
      .finally(() => setLoading(false));
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  // Ditampilkan sesuai urutan input (tidak diurutkan ulang saat mengetik supaya baris tidak loncat)
  const list = rows.map((r, i) => ({ ...r, i }));
  const years = rows.map((r) => r.year);
  // Baris tahun terdekat sebelumnya → untuk menghitung persentase perubahan
  const prevOf = (r) => list
    .filter((x) => Number(x.year) < Number(r.year))
    .sort((a, b) => Number(b.year) - Number(a.year))[0];
  const rowError = (r) => {
    const y = Number(r.year);
    if (!r.year || !Number.isInteger(y) || y < 2000 || y > 2100) return "Tahun 2000–2100";
    if (years.filter((x) => x === r.year).length > 1) return "Tahun dobel";
    if (!Number(r.harga)) return "Harga wajib diisi";
    return null;
  };

  const update = (i, key, value) => { setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [key]: value } : r))); setError(""); };
  const remove = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));
  const add = () => {
    const last = [...list].sort((a, b) => Number(a.year) - Number(b.year))[list.length - 1];
    const nextYear = last ? Math.max((Number(last.year) || THIS_YEAR - 1) + 1, 2000) : THIS_YEAR;
    setRows((prev) => [...prev, { year: String(nextYear), harga: last ? last.harga : String(Math.round(Number(product.hargaPerCarton) || 0) || "") }]);
  };

  const handleSave = async () => {
    if (rows.some(rowError)) { setError("Masih ada isian yang belum benar"); return; }
    setSaving(true);
    try {
      await api.put(`/master-table/product/${product.id}/prices`, {
        prices: rows.map((r) => ({ year: Number(r.year), hargaPerCarton: Number(r.harga) })),
      });
      onSaved?.(`Harga per tahun ${product.name} berhasil disimpan`);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menyimpan harga");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(0,0,0,0.5)" }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg flex flex-col" style={{ border: "1px solid #e2e8f0", maxHeight: "90vh" }}>
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg" style={{ background: "#eff6ff" }}><CalendarRange size={15} style={{ color: "#2563eb" }} /></div>
            <div>
              <span className="text-sm font-bold" style={{ color: "#1e293b" }}>Harga per Tahun</span>
              <p className="text-xs" style={{ color: "#94a3b8" }}>{product.name}</p>
            </div>
          </div>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={18} /></button>
        </div>

        <div className="px-6 py-4 flex flex-col gap-3 overflow-y-auto">
          <div className="px-4 py-3 rounded-lg text-xs leading-relaxed" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", color: "#64748b" }}>
            Dipakai buat ngitung Rupiah di Service Level, Product Performance, Dashboard, dan Stock Distributor sesuai tahun datanya.
            Tahun yang belum diisi ikut harga tahun sebelumnya. Sebelum tahun pertama pakai harga dasar{" "}
            <strong style={{ color: "#1e293b" }}>{rupiah(product.hargaPerCarton)}</strong>.
          </div>

          {loading ? (
            <p className="text-sm text-center py-6" style={{ color: "#94a3b8" }}>Memuat...</p>
          ) : (
            <>
              {list.length > 0 && (
                <div className="grid gap-2 px-1" style={{ gridTemplateColumns: "96px 1fr 84px 32px" }}>
                  <span style={ls}>Tahun</span>
                  <span style={ls}>Harga / Karton (Rp)</span>
                  <span style={ls}>Perubahan</span>
                  <span />
                </div>
              )}
              {list.map((r) => {
                const err = rowError(r);
                const prev = prevOf(r);
                const change = prev ? changeLabel(r.harga, prev.harga) : null;
                return (
                  <div key={r.i}>
                    <div className="grid gap-2 items-center" style={{ gridTemplateColumns: "96px 1fr 84px 32px" }}>
                      <input type="number" value={r.year} onChange={(e) => update(r.i, "year", e.target.value)} style={ic(err && err.startsWith("Tahun"))} />
                      <input type="text" value={fmtRp(r.harga)} onChange={(e) => update(r.i, "harga", parseRp(e.target.value))} placeholder="0" style={ic(err === "Harga wajib diisi")} />
                      <span className="text-xs font-semibold" style={{ color: change?.color || "#cbd5e1" }}>{change ? change.text : "—"}</span>
                      <button type="button" onClick={() => remove(r.i)} title="Hapus tahun ini"
                        className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#fee2e2", color: "#ef4444" }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                    {err && <span className="flex items-center gap-1 mt-1 text-xs" style={{ color: "#ef4444" }}><AlertCircle size={11} />{err}</span>}
                  </div>
                );
              })}
              {list.length === 0 && (
                <p className="text-sm text-center py-4" style={{ color: "#94a3b8" }}>Belum ada harga per tahun, semua tahun pakai harga dasar.</p>
              )}
              <button type="button" onClick={add}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg"
                style={{ border: "1px dashed #93c5fd", color: "#2563eb", background: "#f8fbff" }}>
                <Plus size={13} /> Tambah Tahun
              </button>
            </>
          )}

          {error && <span className="flex items-center gap-1 text-xs" style={{ color: "#ef4444" }}><AlertCircle size={12} />{error}</span>}
        </div>

        <div className="flex gap-3 px-6 py-4" style={{ borderTop: "1px solid #f1f5f9" }}>
          <button type="button" onClick={onClose} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Batal</button>
          <button type="button" onClick={handleSave} disabled={saving || loading} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#2563eb" }}>
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default FormHargaTahunan;
