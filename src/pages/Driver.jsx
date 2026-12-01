/**
 * Driver.jsx
 * Halaman khusus role driver. Isinya (daftar pengiriman, update status) menyusul.
 * Driver tidak bisa membuka Dashboard, Detail, Master Table, User, maupun Activity Log.
 */
import { useNavigate } from "react-router";
import { LogOut, Truck } from "lucide-react";
import BrandMark from "../components/BrandMark";
import { clearSession } from "../utils/auth";

export default function Driver() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const logout = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#f1f5f9" }}>
      {/* Bar atas */}
      <header className="flex items-center justify-between px-6 py-3 bg-white" style={{ borderBottom: "1px solid #e2e8f0" }}>
        <BrandMark />
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{user.name || user.username || "Driver"}</p>
            <p className="text-xs" style={{ color: "#94a3b8" }}>Driver</p>
          </div>
          <button onClick={logout}
            className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg"
            style={{ color: "#ef4444", border: "1px solid #fecaca", background: "white" }}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      {/* Isi */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-10 text-center max-w-md w-full" style={{ border: "1px solid #e2e8f0" }}>
          <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: "#fef3c7" }}>
            <Truck size={26} style={{ color: "#d97706" }} />
          </div>
          <h1 className="text-xl font-bold mb-2" style={{ color: "#1e293b" }}>Driver Page</h1>
          <p className="text-sm" style={{ color: "#64748b" }}>
            Your delivery list will appear here. This page is still being prepared.
          </p>
        </div>
      </main>
    </div>
  );
}
