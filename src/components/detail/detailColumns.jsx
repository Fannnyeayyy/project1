/**
 * detailColumns.jsx
 * Definisi kolom tabel untuk tiap tab di halaman Key Account (Indomaret/Alfamart).
 * Kunci objek sama dengan `key` tab di Detail.jsx.
 */
import StatusChip from "./StatusChip";
import { fmtRp, fmtDate } from "../../utils/format";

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
    { key: "qtyOrder", label: "Qty Order (Karton)" },
    {
      key: "tanggalKeluarPabrik",
      label: "Factory Release Date",
      render: (v) => v ?? "—",
    },
    { key: "eta", label: "ETA" },
    {
      key: "status",
      label: "Status",
      render: (v) => <StatusChip value={v} />,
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
    { key: "stockQuantity", label: "Stock Qty" },
    { key: "avgL3m", label: "Avg L3M" },
    { key: "totalValue", label: "Total Value", render: (v) => fmtRp(v) },
    { key: "periodDate", label: "Period" },
  ],
  stock_delivery: [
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
    { key: "avgL3m", label: "Qty" },
    { key: "totalValue", label: "Total Value", render: (v) => fmtRp(v) },
    {
      key: "isActive",
      label: "Status",
      render: (v) => <StatusChip value={v} />,
    },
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
    { key: "periodDate", label: "Period", render: (v) => fmtDate(v) },
    {
      key: "totalSales",
      label: "Total Sales",
      render: (v, r) => {
        const p = r.Product || r.product;
        return fmtRp(Number(v) * Number(p?.hargaPerCarton || 0));
      },
    },
    {
      key: "actualSales",
      label: "Actual Sales",
      render: (v, r) => {
        const p = r.Product || r.product;
        return fmtRp(Number(v) * Number(p?.hargaPerCarton || 0));
      },
    },
    {
      key: "loseSales",
      label: "Lose Sales",
      render: (v, r) => {
        const p = r.Product || r.product;
        const val = Number(v) * Number(p?.hargaPerCarton || 0);
        return (
          <span
            style={{
              color: val > 0 ? "#ef4444" : "#10b981",
              fontWeight: 600,
            }}
          >
            {fmtRp(val)}
          </span>
        );
      },
    },
    {
      key: "performance",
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
    { key: "week1", label: "Week 1", render: (v) => fmtRp(v) },
    { key: "week2", label: "Week 2", render: (v) => fmtRp(v) },
    { key: "week3", label: "Week 3", render: (v) => fmtRp(v) },
    { key: "week4", label: "Week 4", render: (v) => fmtRp(v) },
    { key: "periodDate", label: "Period" },
  ],
};
