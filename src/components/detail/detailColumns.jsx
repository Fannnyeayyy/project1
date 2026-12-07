/**
 * detailColumns.jsx
 * Definisi kolom tabel untuk tiap tab di halaman Key Account (Indomaret/Alfamart).
 * Kunci objek sama dengan `key` tab di Detail.jsx.
 */
import { Link } from "react-router";
import StatusChip from "./StatusChip";
import { fmtRp, fmtDate } from "../../utils/format";
import { LAST_STEP, stepLabel } from "../../constants/tracking";

// Status performa produk: Lower (turun > 33%), Mid (±33%), Upper (naik > 33%)
const PERFORMANCE_STYLE = {
  Lower: { bg: "#fee2e2", color: "#dc2626", arrow: "▼" },
  Mid:   { bg: "#fef3c7", color: "#b45309", arrow: "●" },
  Upper: { bg: "#d1fae5", color: "#059669", arrow: "▲" },
};
const PerformanceStatus = ({ status, growth, compared }) => {
  if (!status) return <span title="No comparison quarter yet" style={{ color: "#94a3b8" }}>—</span>;
  const st = PERFORMANCE_STYLE[status];
  const pct = `${growth > 0 ? "+" : ""}${growth}%`;
  return (
    <span
      title={`${compared}: ${pct}`}
      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap"
      style={{ background: st.bg, color: st.color }}
    >
      {st.arrow} {status} ({pct})
    </span>
  );
};

// "2026-09-02" → "2 Sep 2026" (versi pendek supaya tabel Stock Distributor tidak kelebaran)
const fmtShortDate = (v) => {
  if (!v) return "—";
  const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

// Tanggal kedaluwarsa + penanda sisa waktu (merah: sudah lewat / ≤ 30 hari, kuning: ≤ 90 hari)
const ExpiryDate = ({ value }) => {
  if (!value) return "—";
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  const now = new Date();
  const days = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  const tag =
    days < 0 ? { text: "Expired", bg: "#fee2e2", color: "#dc2626" }
    : days === 0 ? { text: "Today", bg: "#fee2e2", color: "#dc2626" }
    : days <= 30 ? { text: `${days} days left`, bg: "#fee2e2", color: "#dc2626" }
    : days <= 90 ? { text: `${days} days left`, bg: "#fef3c7", color: "#b45309" }
    : null;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="whitespace-nowrap" style={{ color: "#1e293b" }}>{fmtShortDate(value)}</span>
      {tag && (
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: tag.bg, color: tag.color }}>
          {" "}({tag.text})
        </span>
      )}
    </span>
  );
};

// "2026-11-01" → "November 2026" (Forecast cukup bulan & tahun)
const fmtMonth = (v) => {
  if (!v) return "—";
  const [y, m] = String(v).slice(0, 7).split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

// Harga per karton baris ini (dari backend sudah disesuaikan dengan tahun di kolom Date)
const hargaOf = (r) => Number((r.product || r.Product)?.hargaPerCarton || 0);

/**
 * Nilai Rupiah yang kalau kursor diarahkan memunculkan qty-nya, mis. "62 cartons".
 * Teks tooltip diberi data-export-skip supaya tidak ikut ke Export Excel / sort.
 */
const QtyValue = ({ qty, row, color, bold }) => {
  const n = Number(qty || 0);
  return (
    <span className="relative group inline-block cursor-help"
      style={{ color, fontWeight: bold ? 600 : undefined, borderBottom: "1px dotted #cbd5e1" }}>
      {fmtRp(n * hargaOf(row))}
      <span data-export-skip="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-medium shadow-lg"
        style={{ background: "#1e293b", color: "white", zIndex: 30 }}>
        {n.toLocaleString("id-ID")} {n === 1 ? "carton" : "cartons"}
      </span>
    </span>
  );
};

export const DETAIL_COLUMNS = {
  leadtime: [
    { key: "id", label: "ID" },
    {
      key: "brand",
      label: "Brand",
      render: (_, r) => r.brand?.name ?? "—",
    },
    {
      key: "sub_brand",
      label: "Sub Brand",
      render: (_, r) => r.sub_brand?.name ?? "—",
    },
    {
      key: "product",
      label: "Product",
      render: (_, r) => r.product?.name ?? "—",
    },
    { key: "qtyOrder", sortable: true, label: "Qty Order" },
    {
      key: "tanggalKeluarPabrik",
      sortable: true,
      label: "Factory Release Date",
      render: (v) => v ?? "—",
    },
    { key: "eta", sortable: true, label: "ETA" },
    {
      key: "status",
      label: "Status",
      // SKU di surat jalan: tampilkan juga tahap SJ & driver
      render: (v, r) => (
        <div className="flex flex-col items-start gap-1">
          <StatusChip value={v} />
          {r.deliveryNote && (
            <span className="text-[11px] whitespace-nowrap" style={{ color: "#64748b" }} data-export-skip>
              {r.deliveryNote.trackingStep}/{LAST_STEP} · {stepLabel(r.deliveryNote.trackingStep)}
              {r.driver?.username && <span style={{ color: "#94a3b8" }}> · {r.driver.username}</span>}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "sjNo",
      label: "Surat Jalan",
      // No. SJ → klik untuk buka di Order Tracking
      render: (_, r) => (r.deliveryNote ? (
        <Link to="/order-tracking" state={{ openId: r.deliveryNote.id }} onClick={(e) => e.stopPropagation()}
          className="font-semibold hover:underline whitespace-nowrap" style={{ color: "#2563eb" }}>{r.deliveryNote.sjNo}</Link>
      ) : "—"),
    },
    { key: "notes", label: "Notes", render: (v) => v ?? "—" },
  ],
  stock_distributor: [
    { key: "id", label: "ID" },
    {
      key: "brand",
      label: "Brand",
      render: (_, r) => r.brand?.name ?? "—",
    },
    {
      key: "sub_brand",
      label: "Sub Brand",
      render: (_, r) => r.sub_brand?.name ?? "—",
    },
    {
      key: "product",
      label: "Product",
      render: (_, r) => r.product?.name ?? "—",
    },
    { key: "stockQuantity", sortable: true, label: "Stock Qty" },
    { key: "totalValue", sortable: true, label: "Total Value", render: (v) => fmtRp(v) },
    // 1 baris = 1 batch (produk + expire date), urut FEFO dari backend: expire paling dekat di atas
    { key: "expiredDate", sortable: true, label: "Expire Date", render: (v) => <ExpiryDate value={v} /> },
  ],
  product_performance: [
    { key: "year", sortable: true, label: "Year" },
    { key: "brand", label: "Brand", render: (_, r) => r.brand?.name ?? "—" },
    { key: "sub_brand", label: "Sub Brand", render: (_, r) => r.sub_brand?.name ?? "—" },
    { key: "product", label: "Product", render: (_, r) => r.product?.name ?? "—" },
    { key: "qty", sortable: true, label: "Qty (Cartons)" },
    { key: "value", sortable: true, label: "Value", render: (v) => fmtRp(v) },
    { key: "q1", sortable: true, label: "Q1", render: (v) => v ?? "—" },
    { key: "q2", sortable: true, label: "Q2", render: (v) => v ?? "—" },
    { key: "q3", sortable: true, label: "Q3", render: (v) => v ?? "—" },
    { key: "q4", sortable: true, label: "Q4", render: (v) => v ?? "—" },
    { key: "status", sortable: true, label: "Status", render: (v, r) => <PerformanceStatus status={v} growth={r.growth} compared={r.compared} /> },
  ],
  service_level: [
    { key: "id", label: "ID" },
    {
      key: "brand",
      label: "Brand",
      render: (_, r) => (r.Brand || r.brand)?.name ?? "—",
    },
    {
      key: "sub_brand",
      label: "Sub Brand",
      render: (_, r) => (r.SubBrand || r.sub_brand)?.name ?? "—",
    },
    {
      key: "product",
      label: "Product",
      render: (_, r) => (r.Product || r.product)?.name ?? "—",
    },
    { key: "periodDate", sortable: true, label: "Date", render: (v) => fmtDate(v) },
    {
      key: "totalSales",
      sortable: true,
      label: "Total Sales",
      render: (v, r) => <QtyValue qty={v} row={r} />,
    },
    {
      key: "actualSales",
      sortable: true,
      label: "Actual Sales",
      render: (v, r) => <QtyValue qty={v} row={r} />,
    },
    {
      key: "loseSales",
      sortable: true,
      label: "Lose Sales",
      render: (v, r) => <QtyValue qty={v} row={r} bold color={Number(v) > 0 ? "#ef4444" : "#10b981"} />,
    },
    {
      key: "performance",
      sortable: true,
      label: "Performance (%)",
      render: (v) => (v ? `${v}%` : "—"),
    },
  ],
  forecast: [
    { key: "id", label: "ID" },
    {
      key: "brand",
      label: "Brand",
      render: (_, r) => r.brand?.name ?? "—",
    },
    {
      key: "sub_brand",
      label: "Sub Brand",
      render: (_, r) => (r.sub_brand || r.SubBrand)?.name ?? "—",
    },
    {
      key: "product",
      label: "Product",
      render: (_, r) => (r.product || r.Product)?.name ?? "—",
    },
    // Week 1–4 disimpan dalam karton, ditampilkan dalam Rupiah (karton × harga per karton tahun itu)
    { key: "week1", sortable: true, label: "Week 1", render: (v, r) => <QtyValue qty={v} row={r} /> },
    { key: "week2", sortable: true, label: "Week 2", render: (v, r) => <QtyValue qty={v} row={r} /> },
    { key: "week3", sortable: true, label: "Week 3", render: (v, r) => <QtyValue qty={v} row={r} /> },
    { key: "week4", sortable: true, label: "Week 4", render: (v, r) => <QtyValue qty={v} row={r} /> },
    {
      key: "total",
      sortable: true,
      label: "Total",
      // Jumlah Week 1–4 (dihitung di tampilan, tidak disimpan di database)
      render: (_, r) => (
        <QtyValue bold color="#1e293b" row={r}
          qty={["week1", "week2", "week3", "week4"].reduce((sum, k) => sum + Number(r[k] || 0), 0)} />
      ),
    },
    { key: "periodDate", sortable: true, label: "Date", render: (v) => fmtMonth(v) },
  ],
};  