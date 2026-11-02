/**
 * BrandMark.jsx
 * Logo aplikasi (ikon truk + nama + perusahaan). Sama dengan logo di Sidebar.
 *   size="sm" → navbar Home,  size="lg" → halaman Login
 */
import { Truck } from "lucide-react";
import { APP_NAME, COMPANY } from "../constants/brand";

export default function BrandMark({ size = "sm" }) {
  const lg = size === "lg";
  return (
    <div className={`flex items-center ${lg ? "flex-col gap-3 text-center" : "gap-3"}`}>
      <div
        className={`${lg ? "w-14 h-14 rounded-2xl" : "w-9 h-9 rounded-xl"} flex items-center justify-center flex-shrink-0`}
        style={{ background: "linear-gradient(135deg, #2563eb, #60a5fa)", boxShadow: "0 6px 16px rgba(37,99,235,0.25)" }}
      >
        <Truck size={lg ? 26 : 18} color="white" />
      </div>
      <div>
        <div className={`${lg ? "text-2xl" : "text-base"} font-bold leading-tight`} style={{ color: "#0f172a" }}>{APP_NAME}</div>
        <div className={`${lg ? "text-sm" : "text-xs"} font-medium`} style={{ color: "#64748b" }}>{COMPANY}</div>
      </div>
    </div>
  );
}
