/**
 * StatusChip.jsx
 * Label status pengiriman berwarna (On Process, Delivered, Delayed, Cancelled).
 */
const STATUS_COLORS = {
  "On Process": { bg: "#fef3c7", text: "#d97706", label: "On Process" },
  Delivered: { bg: "#d1fae5", text: "#10b981", label: "Delivered" },
  "Delivered - Short": { bg: "#ffedd5", text: "#c2410c", label: "Delivered – Short" },
  Returning:           { bg: "#fce7f3", text: "#be185d", label: "Returning" }, // batal otomatis, barang dibawa balik
  Delayed: { bg: "#fee2e2", text: "#ef4444", label: "Delayed" },
  Cancelled: { bg: "#f3f4f6", text: "#6b7280", label: "Cancelled" },
};

const StatusChip = ({ value }) => {
  const s = STATUS_COLORS[String(value)] || {
    bg: "#f1f5f9",
    text: "#64748b",
    label: String(value),
  };
  return (
    <span
      className="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap"
      style={{ background: s.bg, color: s.text }}
    >
      {s.label}
    </span>
  );
};

export default StatusChip;