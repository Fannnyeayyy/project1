import { useState } from "react";
import { Link, useLocation } from "react-router";
import { Home, FileText, User, ChevronsLeft, Table2, ChevronDown, Truck, ScrollText, MapPinned } from "lucide-react";

// Identitas aplikasi — diatur di src/constants/brand.js
import { APP_NAME, COMPANY, APP_VERSION } from "../constants/brand";

const DETAIL_SUBS = [
  {
    name: "Key Account", path: "/detail/key-account",
    children: [
      { name: "Indomaret", path: "/detail/key-account/indomaret" },
      { name: "Alfamart",  path: "/detail/key-account/alfamart" },
    ]
  },
  { name: "Modern Trade",             path: "/detail/modern-trade" },
  { name: "General Trade",            path: "/detail/general-trade" },
];

function Sidebar({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = (user.role || "").toLowerCase() === "admin";

  const [detailOpen, setDetailOpen] = useState(
    location.pathname.startsWith("/detail")
  );
  const [kaOpen, setKaOpen] = useState(
    location.pathname.startsWith("/detail/key-account")
  );

  const allMenuItems = [
    { name: "Dashboard",    path: "/dashboard",    icon: Home,     section: "Main" },
    { name: "Detail",       path: "/detail",       icon: FileText, section: "Main", hasDropdown: true },
    { name: "Order Tracking", path: "/order-tracking", icon: MapPinned, section: "Main" },
    { name: "Master Table",  path: "/master-table",  icon: Table2,     section: "Admin" },
    { name: "User",          path: "/user",          icon: User,       section: "Admin" },
    { name: "Activity Log",  path: "/activity-log",  icon: ScrollText, section: "Admin" },
  ];

  const menuItems = isAdmin ? allMenuItems : allMenuItems.filter(m => m.section !== "Admin");
  const isActive  = (path) => location.pathname === path;
  const isDetailActive = location.pathname.startsWith("/detail");
  const sections  = isAdmin ? ["Main", "Admin"] : ["Main"];

  return (
    <aside
      className={`${sidebarOpen ? "w-56" : "w-[72px]"} flex flex-col flex-shrink-0 transition-all duration-300 ease-in-out`}
      style={{ background: "#1e293b", borderRight: "1px solid #273549" }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-[58px] flex-shrink-0" style={{ borderBottom: "1px solid #273549" }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "linear-gradient(135deg, #2563eb, #60a5fa)" }}>
          <Truck size={16} color="white" />
        </div>
        {sidebarOpen && (
          <div>
            <div className="text-sm font-bold text-white leading-tight">{APP_NAME}</div>
            <div className="text-[11px] font-medium" style={{ color: "#94a3b8" }}>{COMPANY}</div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto">
        {sections.map((section) => {
          const items = menuItems.filter(m => m.section === section);
          return (
            <div key={section} className="mb-2">
              {sidebarOpen && (
                <div className="text-[10px] font-semibold uppercase tracking-widest px-2 py-2" style={{ color: "#e2e8f0" }}>
                  {section}
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path);

                  // ── Menu Detail dengan dropdown ──
                  if (item.hasDropdown) {
                    return (
                      <div key={item.path}>
                        {/* Trigger */}
                        <button
                          onClick={() => {
                            if (sidebarOpen) setDetailOpen(o => !o);
                          }}
                          title={!sidebarOpen ? item.name : undefined}
                          className={`w-full flex items-center rounded-lg transition-all duration-150 ${sidebarOpen ? "px-3 py-2.5 justify-between" : "px-0 py-2.5 justify-center"}`}
                          style={{
                            background: isDetailActive ? "#1e3a5f" : "transparent",
                            color: isDetailActive ? "white" : "#94a3b8",
                          }}
                          onMouseEnter={e => { if (!isDetailActive) { e.currentTarget.style.background = "#273549"; e.currentTarget.style.color = "#e2e8f0"; } }}
                          onMouseLeave={e => { if (!isDetailActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; } }}
                        >
                          <div className="flex items-center gap-3">
                            <Icon size={18} className="flex-shrink-0" />
                            {sidebarOpen && <span className="text-sm font-medium">{item.name}</span>}
                          </div>
                          {sidebarOpen && (
                            <ChevronDown
                              size={14}
                              style={{
                                transform: detailOpen ? "rotate(180deg)" : "rotate(0deg)",
                                transition: "transform 0.2s",
                                color: "#64748b",
                              }}
                            />
                          )}
                        </button>

                        {/* Submenu */}
                        {sidebarOpen && detailOpen && (
                          <div className="ml-4 mt-0.5 flex flex-col gap-0.5 pl-3" style={{ borderLeft: "1px solid #273549" }}>
                            {DETAIL_SUBS.map(sub => {
                              // Nested submenu (Key Account)
                              if (sub.children) {
                                const kaActive = location.pathname.startsWith(sub.path);
                                return (
                                  <div key={sub.path}>
                                    <button
                                      onClick={() => setKaOpen(o => !o)}
                                      className="w-full flex items-center justify-between text-xs font-medium px-3 py-2 rounded-lg transition-all duration-150"
                                      style={{
                                        color: kaActive ? "white" : "#94a3b8",
                                        background: kaActive && !kaOpen ? "#2563eb" : "transparent",
                                      }}
                                      onMouseEnter={e => { if (!kaActive) { e.currentTarget.style.background = "#273549"; e.currentTarget.style.color = "#e2e8f0"; } }}
                                      onMouseLeave={e => { if (!kaActive) { e.currentTarget.style.background = kaActive && !kaOpen ? "#2563eb" : "transparent"; e.currentTarget.style.color = kaActive ? "white" : "#94a3b8"; } }}
                                    >
                                      <span>{sub.name}</span>
                                      <ChevronDown size={12} style={{ transform: kaOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s", color: "#64748b" }} />
                                    </button>
                                    {kaOpen && (
                                      <div className="ml-3 mt-0.5 flex flex-col gap-0.5 pl-3" style={{ borderLeft: "1px solid #273549" }}>
                                        {sub.children.map(child => {
                                          const childActive = location.pathname === child.path;
                                          return (
                                            <Link key={child.path} to={child.path}
                                              className="text-xs font-medium px-3 py-2 rounded-lg transition-all duration-150"
                                              style={{ color: childActive ? "white" : "#94a3b8", background: childActive ? "#2563eb" : "transparent" }}
                                              onMouseEnter={e => { if (!childActive) { e.currentTarget.style.background = "#273549"; e.currentTarget.style.color = "#e2e8f0"; } }}
                                              onMouseLeave={e => { if (!childActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; } }}
                                            >
                                              {child.name}
                                            </Link>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              // Normal submenu item
                              const subActive = location.pathname === sub.path;
                              return (
                                <Link
                                  key={sub.path}
                                  to={sub.path}
                                  className="text-xs font-medium px-3 py-2 rounded-lg transition-all duration-150"
                                  style={{
                                    color: subActive ? "white" : "#94a3b8",
                                    background: subActive ? "#2563eb" : "transparent",
                                  }}
                                  onMouseEnter={e => { if (!subActive) { e.currentTarget.style.background = "#273549"; e.currentTarget.style.color = "#e2e8f0"; } }}
                                  onMouseLeave={e => { if (!subActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; } }}
                                >
                                  {sub.name}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // ── Menu biasa ──
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      title={!sidebarOpen ? item.name : undefined}
                      className={`flex items-center gap-3 rounded-lg transition-all duration-150 ${sidebarOpen ? "px-3 py-2.5" : "px-0 py-2.5 justify-center"}`}
                      style={{ background: active ? "#2563eb" : "transparent", color: active ? "white" : "#94a3b8" }}
                      onMouseEnter={e => { if (!active) { e.currentTarget.style.background = "#273549"; e.currentTarget.style.color = "#e2e8f0"; } }}
                      onMouseLeave={e => { if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; } }}
                    >
                      <Icon size={18} className="flex-shrink-0" />
                      {sidebarOpen && <span className="text-sm font-medium">{item.name}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Collapse */}
      <div className="p-3" style={{ borderTop: "1px solid #273549" }}>
        {sidebarOpen && (
          <p className="text-[10px] px-3 pb-2" style={{ color: "#475569" }}>
            {APP_NAME} {APP_VERSION} · © {new Date().getFullYear()}
          </p>
        )}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className={`w-full flex items-center rounded-lg py-2 transition-all duration-150 ${sidebarOpen ? "gap-2 px-3" : "justify-center px-0"}`}
          style={{ color: "#64748b" }}
          onMouseEnter={e => { e.currentTarget.style.background = "#273549"; e.currentTarget.style.color = "#e2e8f0"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#64748b"; }}
        >
          <ChevronsLeft size={18} className={`transition-transform duration-300 ${sidebarOpen ? "" : "rotate-180"}`} />
          {sidebarOpen && <span className="text-xs font-medium">Collapse</span>}
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;