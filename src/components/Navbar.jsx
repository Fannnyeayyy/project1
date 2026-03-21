import { LogOut } from "lucide-react";
import { useNavigate, useLocation } from "react-router";

const PAGE_TITLES = {
  "/dashboard": "Dashboard",
  "/detail/key-account": "Key Account",
  "/detail/modern-trade": "Modern Trade Independent",
  "/detail/general-trade": "General Trade",
  "/master-table": "Master Table",
  "/user": "User Management",
};

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const username = user.name || user.username || "User";
  const role = (user.role || "user").toLowerCase();
  const roleLabel = role === "admin" ? "Administrator" : "User";
  const initial = username.charAt(0).toUpperCase();

  const pageTitle = PAGE_TITLES[location.pathname] || "Dashboard";

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <header className="bg-white flex items-center justify-between px-6 h-[58px] flex-shrink-0" style={{ borderBottom: "1px solid #e2e8f0" }}>
     <h2 className="text-[17px] font-bold text-slate-900 tracking-tight">{pageTitle}</h2>

      <div className="flex items-center gap-4">
        {/* User Info */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-800">{username}</p>
            <p className="text-xs text-slate-400">{roleLabel}</p>
          </div>
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
            style={{ background: role === "admin" ? "linear-gradient(135deg, #2563eb, #60a5fa)" : "linear-gradient(135deg, #10b981, #6ee7b7)" }}
          >
            {initial}
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-lg border transition-all duration-150"
          style={{ color: "#94a3b8", borderColor: "#e2e8f0" }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "#ef4444";
            e.currentTarget.style.borderColor = "#ef4444";
            e.currentTarget.style.background = "#fee2e2";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "#94a3b8";
            e.currentTarget.style.borderColor = "#e2e8f0";
            e.currentTarget.style.background = "transparent";
          }}
        >
          <LogOut size={15} />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;