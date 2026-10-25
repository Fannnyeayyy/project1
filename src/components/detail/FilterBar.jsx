/**
 * FilterBar.jsx
 * Filter Brand, Sub Brand, Bulan, Tahun + badge jumlah filter aktif + tombol Reset.
 */
import { RefreshCw } from "lucide-react";
import { MONTHS_ID } from "../../utils/format";

export default function FilterBar({
  filterBrand, setFilterBrand,
  filterSubBrand, setFilterSubBrand,
  filterMonth, setFilterMonth,
  filterYear, setFilterYear,
  brands, filteredSubBrands, availableMonths, availableYears,
  activeFilterCount, onReset,
  color, bg,
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <select value={filterBrand} onChange={(e) => { setFilterBrand(e.target.value); setFilterSubBrand(""); }}
        className="text-xs px-3 py-1.5 rounded-lg outline-none" style={{ border: `1px solid ${filterBrand ? color : "#e2e8f0"}`, color: "#1e293b", minWidth: 130 }}>
        <option value="">All Brands</option>
        {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <select value={filterSubBrand} onChange={(e) => setFilterSubBrand(e.target.value)}
        className="text-xs px-3 py-1.5 rounded-lg outline-none" style={{ border: `1px solid ${filterSubBrand ? color : "#e2e8f0"}`, color: "#1e293b", minWidth: 130 }}>
        <option value="">All Sub Brands</option>
        {filteredSubBrands.map((sb) => <option key={sb.id} value={sb.id}>{sb.name}</option>)}
      </select>
      <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}
        className="text-xs px-3 py-1.5 rounded-lg outline-none" style={{ border: `1px solid ${filterMonth ? color : "#e2e8f0"}`, color: "#1e293b", minWidth: 120 }}>
        <option value="">All Months</option>
        {availableMonths.map((m) => <option key={m} value={m}>{MONTHS_ID[m - 1]}</option>)}
      </select>
      <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)}
        className="text-xs px-3 py-1.5 rounded-lg outline-none" style={{ border: `1px solid ${filterYear ? color : "#e2e8f0"}`, color: "#1e293b", minWidth: 100 }}>
        <option value="">All Years</option>
        {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      {activeFilterCount > 0 && (
        <span
          className="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap"
          style={{ background: bg, color: color }}
        >
          {activeFilterCount} filter aktif
        </span>
      )}
      <button onClick={onReset}
        disabled={activeFilterCount === 0}
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>
        <RefreshCw size={12} /> Reset
      </button>
    </div>
  );
}
