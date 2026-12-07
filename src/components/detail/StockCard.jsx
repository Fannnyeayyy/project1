/**
 * StockCard.jsx — KARTU STOK
 * Riwayat keluar-masuk 1 produk: tanggal, keterangan, masuk, keluar, sisa, oleh siapa.
 * Dicatat otomatis dari Sell In, Sell Out (FEFO per batch), pembatalan, dan input admin di Stock Distributor.
 * Klik no. surat jalan → buka detail pengiriman di Order Tracking.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { X, Download, ArrowDownCircle, ArrowUpCircle, Package } from "lucide-react";
import { getStockCard } from "../../services/detailService";
import { exportToExcel } from "../../utils/exportExcel";

const SOURCE_LABEL = {
  inbound: "Sell In received",
  outbound: "Sell Out departed (FEFO)",
  cancel: "Sell Out cancelled — returned",
  manual_add: "Added manually",
  manual_edit: "Quantity edited",
  manual_delete: "Batch deleted",
  sales: "Sales shipped (weekly)",
  expired: "Expired — written off",
};

const fmtTime = (v) => new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const fmtExp = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : null);

const EXPORT_COLUMNS = [
  { key: "createdAt", label: "Date", render: (v) => (v ? fmtTime(v) : "") },
  { key: "source", label: "Description", render: (v, r) => r.label || SOURCE_LABEL[v] || v },
  { key: "reference", label: "Reference", render: (v) => v || "" },
  { key: "expiredDate", label: "Batch (Exp)", render: (v) => v || "" },
  { key: "in", label: "In", render: (_, r) => (r.type === "in" ? r.qty : "") },
  { key: "out", label: "Out", render: (_, r) => (r.type === "out" ? r.qty : "") },
  { key: "balance", label: "Balance" },
  { key: "username", label: "By", render: (v) => v || "" },
  { key: "note", label: "Note", render: (v) => v || "" },
];

export default function StockCard({ product, onClose }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!product) return;
    getStockCard(product.productId, { from: from || undefined, to: to || undefined }).then((r) => {
      if (r.success) { setData(r.data); setError(""); } else setError(r.message);
    });
  }, [product, from, to]);

  if (!product) return null;

  const rows = data?.rows || [];
  const doExport = () => {
    const name = data?.product?.name || "Product";
    exportToExcel({
      columns: EXPORT_COLUMNS,
      data: [
        { createdAt: null, label: `Opening balance${from ? ` (${from})` : ""}`, balance: data.opening },
        ...rows,
        { createdAt: null, label: "Closing balance", balance: data.closing },
      ],
      fileName: `Stock_Card_${name.replace(/[^\w]+/g, "_")}`,
      sheetName: "Stock Card",
    });
  };

  const th = "px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap";
  const inp = { border: "1px solid #e2e8f0", borderRadius: 8, padding: "6px 10px", fontSize: 13, color: "#1e293b", outline: "none" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.5)" }} onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Judul */}
        <div className="flex items-start justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Stock Card</p>
            <p className="text-base font-bold" style={{ color: "#1e293b" }}>{data?.product?.name || product.name}</p>
            <p className="text-xs" style={{ color: "#94a3b8" }}>Every stock in & out for this product · same for all channels</p>
          </div>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={20} /></button>
        </div>

        {/* Ringkasan + filter */}
        <div className="px-6 py-4 flex flex-wrap items-end gap-4" style={{ borderBottom: "1px solid #f1f5f9", background: "#f8fafc" }}>
          {data && [
            { label: "Opening", value: data.opening, color: "#475569" },
            { label: "In", value: `+${data.totalIn}`, color: "#059669" },
            { label: "Out", value: `−${data.totalOut}`, color: "#dc2626" },
            { label: "Closing", value: data.closing, color: "#1e293b" },
          ].map((s) => (
            <div key={s.label} className="min-w-[80px]">
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>{s.label}</p>
              <p className="text-xl font-bold" style={{ color: s.color }}>{s.value}</p>
            </div>
          ))}
          <div className="flex items-end gap-2 ml-auto">
            <label className="text-xs" style={{ color: "#64748b" }}>From<br /><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} style={inp} /></label>
            <label className="text-xs" style={{ color: "#64748b" }}>To<br /><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} style={inp} /></label>
            {(from || to) && <button onClick={() => { setFrom(""); setTo(""); }} className="text-xs font-semibold px-2 py-2" style={{ color: "#2563eb" }}>Reset</button>}
            <button onClick={doExport} disabled={!data}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-40"
              style={{ background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" }}>
              <Download size={13} /> Export Excel
            </button>
          </div>
        </div>

        {/* Batch saat ini */}
        {data?.batches?.length > 0 && (
          <div className="px-6 py-3 flex flex-wrap items-center gap-2" style={{ borderBottom: "1px solid #f1f5f9" }}>
            <span className="text-xs font-semibold flex items-center gap-1" style={{ color: "#64748b" }}><Package size={13} /> Current batches (FEFO):</span>
            {data.batches.map((b) => (
              <span key={b.id} className="text-xs px-2.5 py-1 rounded-full" style={{ background: "#fef3c7", color: "#92400e" }}>
                {b.stockQuantity} ctn · exp {fmtExp(b.expiredDate)}
              </span>
            ))}
          </div>
        )}

        {/* Tabel */}
        <div className="overflow-auto flex-1">
          {error && <p className="p-6 text-sm" style={{ color: "#ef4444" }}>{error}</p>}
          {data && (
            <table className="w-full">
              <thead className="sticky top-0 bg-white">
                <tr style={{ borderBottom: "1px solid #e2e8f0", background: "#f8fafc" }}>
                  <th className={`${th} text-left`} style={{ color: "#64748b" }}>Date</th>
                  <th className={`${th} text-left`} style={{ color: "#64748b" }}>Description</th>
                  <th className={`${th} text-right`} style={{ color: "#059669" }}>In</th>
                  <th className={`${th} text-right`} style={{ color: "#dc2626" }}>Out</th>
                  <th className={`${th} text-right`} style={{ color: "#64748b" }}>Balance</th>
                  <th className={`${th} text-left`} style={{ color: "#64748b" }}>By</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: "1px solid #f1f5f9", background: "#fafafa" }}>
                  <td className="px-4 py-2.5 text-xs" style={{ color: "#94a3b8" }}>{from || "—"}</td>
                  <td className="px-4 py-2.5 text-sm italic" style={{ color: "#64748b" }}>
                    Opening balance {from ? "" : "(before recording started)"}
                  </td>
                  <td /><td />
                  <td className="px-4 py-2.5 text-sm font-bold text-right" style={{ color: "#475569" }}>{data.opening}</td>
                  <td />
                </tr>
                {rows.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-sm" style={{ color: "#94a3b8" }}>No stock movement in this period</td></tr>
                )}
                {rows.map((m) => {
                  const isIn = m.type === "in";
                  const Icon = isIn ? ArrowDownCircle : ArrowUpCircle;
                  return (
                    <tr key={m.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap" style={{ color: "#64748b" }}>{fmtTime(m.createdAt)}</td>
                      <td className="px-4 py-2.5 text-sm" style={{ color: "#1e293b" }}>
                        <span className="flex items-center gap-1.5 font-semibold">
                          <Icon size={14} style={{ color: isIn ? "#059669" : "#dc2626" }} />
                          {SOURCE_LABEL[m.source] || m.source}
                        </span>
                        <span className="text-xs" style={{ color: "#64748b" }}>
                          {m.reference && (m.deliveryNoteId ? (
                            <button onClick={() => navigate("/order-tracking", { state: { openId: m.deliveryNoteId } })}
                              className="font-semibold hover:underline" style={{ color: "#2563eb" }}>{m.reference}</button>
                          ) : <span className="font-semibold">{m.reference}</span>)}
                          {m.reference && (m.note || m.expiredDate) ? " · " : ""}
                          {m.note}
                          {m.expiredDate && <> {m.note ? "· " : ""}batch exp {fmtExp(m.expiredDate)}</>}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-sm font-bold text-right" style={{ color: "#059669" }}>{isIn ? `+${m.qty}` : ""}</td>
                      <td className="px-4 py-2.5 text-sm font-bold text-right" style={{ color: "#dc2626" }}>{!isIn ? `−${m.qty}` : ""}</td>
                      <td className="px-4 py-2.5 text-sm font-semibold text-right" style={{ color: "#1e293b" }}>{m.balance}</td>
                      <td className="px-4 py-2.5 text-xs" style={{ color: "#64748b" }}>{m.username || "—"}</td>
                    </tr>
                  );
                })}
                <tr style={{ background: "#f8fafc" }}>
                  <td />
                  <td className="px-4 py-2.5 text-sm font-bold" style={{ color: "#1e293b" }}>Closing balance</td>
                  <td className="px-4 py-2.5 text-sm font-bold text-right" style={{ color: "#059669" }}>+{data.totalIn}</td>
                  <td className="px-4 py-2.5 text-sm font-bold text-right" style={{ color: "#dc2626" }}>−{data.totalOut}</td>
                  <td className="px-4 py-2.5 text-sm font-bold text-right" style={{ color: "#1e293b" }}>{data.closing}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}