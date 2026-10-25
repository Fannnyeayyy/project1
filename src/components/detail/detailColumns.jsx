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
    { key: "qtyOrder", sortable: true, label: "Qty Order (Karton)" },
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
    { key: "stockQuantity", sortable: true, label: "Stock Qty" },
    { key: "avgL3m", sortable: true, label: "Avg L3M" },
    { key: "totalValue", sortable: true, label: "Total Value", render: (v) => fmtRp(v) },
    { key: "periodDate", sortable: true, label: "Period" },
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
    { key: "avgL3m", sortable: true, label: "Qty" },
    { key: "totalValue", sortable: true, label: "Total Value", render: (v) => fmtRp(v) },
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
    { key: "periodDate", sortable: true, label: "Period", render: (v) => fmtDate(v) },
    {
      key: "totalSales",
      sortable: true,
      label: "Total Sales",
      render: (v, r) => {
        const p = r.Product || r.product;
        return fmtRp(Number(v) * Number(p?.hargaPerCarton || 0));
      },
    },
    {
      key: "actualSales",
      sortable: true,
      label: "Actual Sales",
      render: (v, r) => {
        const p = r.Product || r.product;
        return fmtRp(Number(v) * Number(p?.hargaPerCarton || 0));
      },
    },
    {
      key: "loseSales",
      sortable: true,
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
    { key: "week1", label: "Week 1", render: (v) => fmtRp(v) },
    { key: "week2", label: "Week 2", render: (v) => fmtRp(v) },
    { key: "week3", label: "Week 3", render: (v) => fmtRp(v) },
    { key: "week4", label: "Week 4", render: (v) => fmtRp(v) },
    { key: "periodDate", sortable: true, label: "Period" },
  ],
};