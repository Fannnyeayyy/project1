/**
 * StatusChip.jsx
 * Label status berwarna (Active, Pending, Delivered, dll).
 */
const STATUS_COLORS = {
  true: { bg: "#d1fae5", text: "#10b981", label: "Active" },
  false: { bg: "#fee2e2", text: "#ef4444", label: "Inactive" },
  Pending: { bg: "#f1f5f9", text: "#64748b", label: "Pending" },
  "In Transit": { bg: "#dbeafe", text: "#2563eb", label: "In Transit" },
  "On Process": { bg: "#fef3c7", text: "#d97706", label: "On Process" },
  Delivered: { bg: "#d1fae5", text: "#10b981", label: "Delivered" },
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
      className="text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background: s.bg, color: s.text }}
    >
      {s.label}
    </span>
  );
};

export default StatusChip;