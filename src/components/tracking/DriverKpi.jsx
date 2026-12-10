/**
 * DriverKpi.jsx — tab "Driver KPI" di halaman Order Tracking.
 * Dihitung dari surat jalan yang SELESAI dalam periode (lihat backend sj.service.js → driverKpi):
 *   On time      = semua tujuan di-check in paling lambat di ETA AWAL (ETA yang dimundurkan tetap dihitung telat)
 *   Force majeure yang disetujui admin tidak dihitung di persentase on time
 *   Fulfillment  = qty diterima ÷ qty SJ · Short = tanggung jawab driver · Damaged = lose sales
 *   Penalty      = 10% dari nilai kurang + rusak kalau di atas Rp1 juta per SJ
 *   Truck fill   = rata-rata muatan SJ ÷ kapasitas truknya (truk dipakai efisien atau sering setengah kosong)
 * Klik baris driver → daftar SJ difilter ke driver itu.
 */
import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, Info } from "lucide-react";
import { getDriverKpi } from "../../services/trackingService";
import { fmtPctFloor as fmtPct, fmtRp, todayIso, addDaysIso } from "../../constants/tracking";
import { exportToExcel } from "../../utils/exportExcel";

const PERIODS = [
  { key: "month", label: "This month" },
  { key: "30", label: "Last 30 days" },
  { key: "90", label: "Last 90 days" },
  { key: "year", label: "This year" },
];
const rangeOf = (key) => {
  const to = todayIso();
  if (key === "month") return { from: `${to.slice(0, 7)}-01`, to };
  if (key === "year") return { from: `${to.slice(0, 4)}-01-01`, to };
  return { from: addDaysIso(to, -(parseInt(key) - 1)), to };
};
const toneOnTime = (v) => (v == null ? "#94a3b8" : v >= 90 ? "#059669" : v >= 75 ? "#d97706" : "#dc2626");
const th = "px-2.5 py-3 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap text-right";
const td = "px-2.5 py-3 text-sm text-right whitespace-nowrap";

const EXPORT_COLUMNS = [
  { key: "username", label: "Driver" },
  { key: "trips", label: "SJ Completed" },
  { key: "sellIn", label: "Sell In" },
  { key: "sellOut", label: "Sell Out" },
  { key: "onTime", label: "On Time" },
  { key: "late", label: "Late" },
  { key: "fmExcused", label: "Force Majeure (excused)" },
  { key: "onTimePct", label: "On Time %", render: (v) => (v == null ? "" : v) },
  { key: "autoCancelled", label: "Auto-cancelled" },
  { key: "ordered", label: "Qty SJ" },
  { key: "received", label: "Qty Received" },
  { key: "fulfillmentPct", label: "Fulfillment %", render: (v) => (v == null ? "" : v) },
  { key: "fillPct", label: "Truck Fill %", render: (v) => (v == null ? "" : v) },
  { key: "short", label: "Short" },
  { key: "damaged", label: "Damaged" },
  { key: "lossValue", label: "Loss (Rp)" },
  { key: "penalty", label: "Penalty (Rp)" },
];

export default function DriverKpi({ onPickDriver }) {
  const [period, setPeriod] = useState("90");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (key = period) => {
    setLoading(true);
    const res = await getDriverKpi(rangeOf(key));
    setLoading(false);
    if (!res.success) return setError(res.message);
    setError("");
    setRows([...res.data].sort((a, b) => (b.onTimePct ?? -1) - (a.onTimePct ?? -1) || b.trips - a.trips));
  };
  useEffect(() => { load(period); }, [period]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = useMemo(() => {
    const sum = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
    const t = Object.fromEntries(["trips", "onTime", "late", "fmExcused", "autoCancelled", "ordered", "received", "short", "damaged", "lossValue", "penalty", "fmPending", "fillSum", "fillCount"].map((k) => [k, sum(k)]));
    t.onTimePct = t.onTime + t.late ? (t.onTime / (t.onTime + t.late)) * 100 : null;
    t.fulfillmentPct = t.ordered ? (t.received / t.ordered) * 100 : null;
    t.fillPct = t.fillCount ? (t.fillSum / t.fillCount) * 100 : null;
    return t;
  }, [rows]);

  const range = rangeOf(period);
  const sel = { border: "1px solid #e2e8f0", borderRadius: 8, padding: "7px 10px", fontSize: 13, color: "#1e293b", background: "white", outline: "none" };

  return (
    <div className="bg-white rounded-xl overflow-hidden flex flex-col flex-1 min-h-[420px]" style={{ border: "1px solid #e2e8f0" }}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 shrink-0" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div>
          <span className="text-sm font-bold" style={{ color: "#1e293b" }}>Driver KPI</span>
          <p className="text-xs" style={{ color: "#94a3b8" }}>Completed surat jalan · {range.from} to {range.to}</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={period} onChange={(e) => setPeriod(e.target.value)} style={sel}>
            {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          <button onClick={() => exportToExcel({ columns: EXPORT_COLUMNS, data: rows, fileName: `Driver_KPI_${range.from}_${range.to}`, sheetName: "Driver KPI" })}
            disabled={!rows.length} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-40"
            style={{ background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" }}>
            <Download size={13} /> Export Excel
          </button>
          <button onClick={() => load()} disabled={loading} className="p-2 rounded-lg disabled:opacity-50" style={{ border: "1px solid #e2e8f0", color: "#475569" }} title="Refresh">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="px-6 py-2.5 flex items-start gap-2 text-xs shrink-0" style={{ background: "#f8fafc", borderBottom: "1px solid #f1f5f9", color: "#64748b" }}>
        <Info size={13} className="shrink-0 mt-0.5" />
        <span>
          <strong>On time</strong> = every stop checked in by its ETA (order day + 3). <strong style={{ color: "#be185d" }}>Auto-cancelled</strong> = not checked in within 10 days of departure, counts as late.
          Approved <strong style={{ color: "#6d28d9" }}>force majeure</strong> is left out of the on-time %. <strong>Short</strong> is the driver's responsibility,
          <strong> damaged</strong> becomes lose sales. <strong>Penalty</strong> = 10% of short + damaged value when it is over Rp1M per SJ.
        </span>
      </div>

      {error && <p className="px-6 py-3 text-sm font-semibold" style={{ color: "#ef4444" }}>{error}</p>}

      <div className="overflow-auto flex-1 min-h-0">
        <table className="w-full">
          <thead className="sticky top-0 z-10" style={{ background: "#f8fafc", boxShadow: "0 1px 0 #e2e8f0" }}>
            <tr style={{ color: "#64748b" }}>
              <th className={`${th} text-left`}>Driver</th>
              <th className={th}>SJ done</th>
              <th className={`${th} text-left`} style={{ minWidth: 150 }}>On time</th>
              <th className={th}>Late</th>
              <th className={th} style={{ color: "#6d28d9" }}>Force maj.</th>
              <th className={th}>Auto-cancelled</th>
              <th className={th}>Fulfillment</th>
              <th className={th}>Truck fill</th>
              <th className={th} style={{ color: "#d97706" }}>Short / Dmg</th>
              <th className={th} style={{ color: "#dc2626" }}>Penalty</th>
              <th className={th}>Now</th>
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && (
              <tr><td colSpan={11} className="px-6 py-12 text-center text-sm" style={{ color: "#94a3b8" }}>No driver accounts yet</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.driverId} onClick={() => onPickDriver?.(r.driverId)} className="cursor-pointer hover:bg-slate-50" style={{ borderBottom: "1px solid #f1f5f9" }}
                title="Show this driver's surat jalan">
                <td className={`${td} text-left font-semibold`} style={{ color: "#1e293b" }}>{r.username}</td>
                <td className={td} style={{ color: "#1e293b" }}>
                  {r.trips}
                  <span className="block text-[11px]" style={{ color: "#94a3b8" }}>{r.sellIn} in · {r.sellOut} out</span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f1f5f9" }}>
                      <div className="h-full rounded-full" style={{ width: `${r.onTimePct ?? 0}%`, background: toneOnTime(r.onTimePct) }} />
                    </div>
                    <span className="text-sm font-bold w-12 text-right" style={{ color: toneOnTime(r.onTimePct) }}>{fmtPct(r.onTimePct)}</span>
                  </div>
                  <span className="text-[11px]" style={{ color: "#94a3b8" }}>{r.onTime} of {r.onTime + r.late} counted</span>
                </td>
                <td className={td} style={{ color: r.late ? "#dc2626" : "#94a3b8" }}>{r.late}</td>
                <td className={td} style={{ color: r.fmExcused ? "#6d28d9" : "#94a3b8" }}>{r.fmExcused}</td>
                <td className={td} style={{ color: r.autoCancelled ? "#be185d" : "#94a3b8" }}>{r.autoCancelled}</td>
                <td className={td} style={{ color: r.fulfillmentPct != null && r.fulfillmentPct < 100 ? "#c2410c" : "#059669", fontWeight: 700 }}>{fmtPct(r.fulfillmentPct)}</td>
                <td className={td} style={{ color: r.fillPct == null ? "#94a3b8" : r.fillPct >= 80 ? "#059669" : r.fillPct >= 50 ? "#475569" : "#b45309" }}>
                  {r.fillPct == null ? "—" : `${Math.round(r.fillPct)}%`}
                </td>
                <td className={td}>
                  <span style={{ color: r.short ? "#d97706" : "#94a3b8" }}>{r.short}</span>
                  <span style={{ color: "#cbd5e1" }}> / </span>
                  <span style={{ color: r.damaged ? "#dc2626" : "#94a3b8" }}>{r.damaged}</span>
                  {r.lossValue > 0 && <span className="block text-[11px]" style={{ color: "#94a3b8" }}>loss {fmtRp(r.lossValue)}</span>}
                </td>
                <td className={td} style={{ color: r.penalty ? "#dc2626" : "#94a3b8", fontWeight: r.penalty ? 700 : 400 }}>
                  {r.penalty ? fmtRp(r.penalty) : "—"}
                  {r.penaltyCount > 0 && <span className="block text-[11px] font-normal" style={{ color: "#94a3b8" }}>{r.penaltyCount} SJ</span>}
                </td>
                <td className={td}>
                  {r.activeSJ > 0 ? <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#dbeafe", color: "#1d4ed8" }}>On a trip</span>
                    : r.waitingSJ > 0 ? <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#fef3c7", color: "#b45309" }}>{r.waitingSJ} waiting</span>
                      : <span className="text-[11px]" style={{ color: "#94a3b8" }}>Free</span>}
                  {r.fmPending > 0 && <span className="block text-[10px] font-bold mt-1" style={{ color: "#b45309" }}>FM PENDING</span>}
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="sticky bottom-0" style={{ background: "#f8fafc", boxShadow: "0 -1px 0 #e2e8f0" }}>
              <tr>
                <td className={`${td} text-left font-bold`} style={{ color: "#1e293b" }}>All drivers</td>
                <td className={`${td} font-bold`}>{total.trips}</td>
                <td className="px-3 py-3 text-sm font-bold" style={{ color: toneOnTime(total.onTimePct) }}>{fmtPct(total.onTimePct)}</td>
                <td className={`${td} font-bold`}>{total.late}</td>
                <td className={`${td} font-bold`}>{total.fmExcused}</td>
                <td className={`${td} font-bold`}>{total.autoCancelled}</td>
                <td className={`${td} font-bold`}>{fmtPct(total.fulfillmentPct)}</td>
                <td className={`${td} font-bold`}>{total.fillPct == null ? "—" : `${Math.round(total.fillPct)}%`}</td>
                <td className={`${td} font-bold`}>
                  {total.short} / {total.damaged}
                  <span className="block text-[11px] font-normal" style={{ color: "#94a3b8" }}>loss {fmtRp(total.lossValue)}</span>
                </td>
                <td className={`${td} font-bold`} style={{ color: "#dc2626" }}>{fmtRp(total.penalty)}</td>
                <td className={td} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}