/**
 * BrandPerformanceCard.jsx
 * Actual Sales vs Lose Sales satu brand selama 3 bulan (berakhir di bulan yang dipilih di filter).
 * Data gabungan semua channel (Indomaret, Alfamart, Modern Trade, General Trade), dari Service Level.
 */
import { TrendingUp, TrendingDown } from "lucide-react";

// Rp 13.091.022.000 → "Rp 13.09 B" (nilai lengkap muncul saat kursor diarahkan)
const compactRp = (n) => {
  const v = Number(n || 0);
  const abs = Math.abs(v);
  if (abs >= 1e12) return `Rp ${(v / 1e12).toFixed(2)} T`;
  if (abs >= 1e9) return `Rp ${(v / 1e9).toFixed(2)} B`;
  if (abs >= 1e6) return `Rp ${(v / 1e6).toFixed(1)} M`;
  return `Rp ${v.toLocaleString("id-ID")}`;
};

export default function BrandPerformanceCard({
  brands, selectedBrand, onSelectBrand,
  subBrandChart,
  activePrefix = "",
  fmtM,
}) {
  const maxValue = Math.max(...subBrandChart.map((d) => d.actual + d.lose), 1);

  // Pertumbuhan bulan terakhir di grafik dibanding bulan sebelumnya
  const last = subBrandChart.at(-1);
  const prev = subBrandChart.at(-2);
  const growth = last && prev && prev.actual > 0 ? ((last.actual - prev.actual) / prev.actual) * 100 : null;
  const isPositive = growth !== null && growth >= 0;

  const isActive = (month) => (activePrefix ? month?.startsWith(activePrefix) : false);
  const losePct = (d) => (d.actual + d.lose > 0 ? (d.lose / (d.actual + d.lose)) * 100 : 0);

  return (
    <div className="bg-white rounded-xl overflow-hidden flex flex-col h-full" style={{ border: "1px solid #e2e8f0" }}>

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Brand Performance</span>
          <p className="text-[11px]" style={{ color: "#94a3b8" }}>Last 3 months · All channels</p>
        </div>
        <div className="flex gap-1.5">
          {brands.map((b) => (
            <button
              key={b.name}
              onClick={() => onSelectBrand(b.name)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
              style={{
                background: selectedBrand === b.name ? "#2563eb" : "#f1f5f9",
                color: selectedBrand === b.name ? "white" : "#64748b",
                border: "none", cursor: "pointer",
              }}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 flex-1 flex flex-col">
        {subBrandChart.length > 0 ? (
          <>
            {/* Grafik batang: Actual & Lose berdampingan, skala sama (0 → nilai terbesar) */}
            <div className="flex items-end gap-5 mb-3 flex-1" style={{ minHeight: "220px" }}>
              {subBrandChart.map((d) => {
                const active = isActive(d.month);
                return (
                  <div key={d.month} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                    <span className="text-xs font-bold whitespace-nowrap" title={fmtM(d.actual)}
                      style={{ color: active ? "#2563eb" : "#475569" }}>
                      {compactRp(d.actual)}
                    </span>
                    <div className="w-full flex gap-1.5 items-end" style={{ flex: 1 }}>
                      <div className="flex-1 flex items-end h-full">
                        <div
                          className="w-full rounded-t-md transition-all duration-500"
                          title={`Actual: ${fmtM(d.actual)}`}
                          style={{
                            height: `${(d.actual / maxValue) * 100}%`,
                            minHeight: d.actual > 0 ? 4 : 0,
                            background: active ? "linear-gradient(180deg, #60a5fa, #2563eb)" : "linear-gradient(180deg, #bfdbfe, #93c5fd)",
                          }}
                        />
                      </div>
                      <div className="flex-1 flex items-end h-full">
                        <div
                          className="w-full rounded-t-md transition-all duration-500"
                          title={`Lose: ${fmtM(d.lose)}`}
                          style={{
                            height: `${(d.lose / maxValue) * 100}%`,
                            minHeight: d.lose > 0 ? 4 : 0,
                            background: active ? "linear-gradient(180deg, #fca5a5, #ef4444)" : "linear-gradient(180deg, #fecaca, #fca5a5)",
                          }}
                        />
                      </div>
                    </div>
                    <span className="text-xs whitespace-nowrap" style={{ color: active ? "#2563eb" : "#94a3b8", fontWeight: active ? 700 : 500 }}>
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex gap-4 mb-4">
              <div className="flex items-center gap-1.5">
                <div style={{ width: 10, height: 10, borderRadius: 3, background: "linear-gradient(180deg,#60a5fa,#2563eb)" }} />
                <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 500 }}>Actual Sales</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div style={{ width: 10, height: 10, borderRadius: 3, background: "linear-gradient(180deg,#fca5a5,#ef4444)" }} />
                <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 500 }}>Lose Sales</span>
              </div>
            </div>

            {/* Ringkasan per bulan */}
            <div className="pt-4" style={{ borderTop: "1px solid #f1f5f9" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "#94a3b8" }}>Monthly Summary</p>
                {growth !== null && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg" style={{ background: isPositive ? "#d1fae5" : "#fee2e2" }}
                    title={`${last.label} vs ${prev.label}`}>
                    {isPositive
                      ? <TrendingUp size={12} style={{ color: "#10b981" }} />
                      : <TrendingDown size={12} style={{ color: "#ef4444" }} />}
                    <span className="text-xs font-bold" style={{ color: isPositive ? "#10b981" : "#ef4444" }}>
                      {isPositive ? "+" : ""}{growth.toFixed(1)}%
                    </span>
                    <span className="text-[11px]" style={{ color: isPositive ? "#059669" : "#dc2626" }}>vs {prev.label}</span>
                  </div>
                )}
              </div>
              <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${subBrandChart.length}, minmax(0, 1fr))` }}>
                {subBrandChart.map((d) => {
                  const active = isActive(d.month);
                  return (
                    <div key={d.month} className="rounded-xl p-3"
                      style={{ background: active ? "#eff6ff" : "#f8fafc", border: `1px solid ${active ? "#bfdbfe" : "#f1f5f9"}` }}>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: active ? "#2563eb" : "#94a3b8" }}>
                        {d.label}
                      </p>
                      <p className="text-sm font-bold whitespace-nowrap" style={{ color: "#1e293b" }} title={`Actual: ${fmtM(d.actual)}`}>
                        {compactRp(d.actual)}
                      </p>
                      <p className="text-xs font-semibold whitespace-nowrap" style={{ color: "#ef4444" }} title={`Lose: ${fmtM(d.lose)}`}>
                        {compactRp(d.lose)} lose
                      </p>
                      <p className="text-[11px] mt-1" style={{ color: "#94a3b8" }}>{losePct(d).toFixed(1)}% of demand</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-sm" style={{ color: "#94a3b8" }}>No data yet</p>
          </div>
        )}
      </div>
    </div>
  );
}