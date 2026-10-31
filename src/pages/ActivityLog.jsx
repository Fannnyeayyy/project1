/**
 * ActivityLog.jsx
 * Halaman riwayat aktivitas pengguna (khusus admin):
 * siapa melakukan apa, di modul mana, dan kapan.
 */
import { useState, useEffect, useMemo } from "react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import Toast from "../components/Toast";
import DataTable from "../components/detail/DataTable";
import { ScrollText, LogIn, ShieldAlert, PencilLine, X } from "lucide-react";
import { ambilActivityLog } from "../services/activityLogService";

const ACTION_STYLE = {
  Login:         { bg: "#dbeafe", text: "#2563eb" },
  "Login Gagal": { bg: "#fee2e2", text: "#ef4444" },
  Tambah:        { bg: "#d1fae5", text: "#059669" },
  Edit:          { bg: "#fef3c7", text: "#b45309" },
  Hapus:         { bg: "#fee2e2", text: "#dc2626" },
};

const fmtWaktu = (v) =>
  new Date(v).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const COLUMNS = [
  { key: "createdAt", label: "Waktu", sortable: true, render: (v) => fmtWaktu(v) },
  { key: "username", label: "User", sortable: true },
  {
    key: "action", label: "Aktivitas",
    render: (v) => {
      const s = ACTION_STYLE[v] || { bg: "#f1f5f9", text: "#64748b" };
      return <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: s.bg, color: s.text }}>{v}</span>;
    },
  },
  { key: "module", label: "Halaman", sortable: true },
  { key: "description", label: "Keterangan", render: (v) => v || "—" },
];

// Dropdown yang sedang dipakai diberi border biru
const selectStyle = (active) => ({ border: `1px solid ${active ? "#2563eb" : "#e2e8f0"}`, color: "#1e293b", background: "white" });
const PERIODS = [
  { value: "", label: "Semua" },
  { value: "0", label: "Hari ini" },
  { value: "7", label: "7 hari" },
  { value: "30", label: "30 hari" },
];
const isToday = (v) => new Date(v).toDateString() === new Date().toDateString();

export default function ActivityLog() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ isOpen: false, type: "success", message: "" });

  const [fUser, setFUser] = useState("");
  const [fModule, setFModule] = useState("");
  const [fAction, setFAction] = useState("");
  const [fPeriod, setFPeriod] = useState(""); // "" = semua, "0" = hari ini, "7" / "30" = n hari terakhir

  // silent = muat ulang di belakang layar tanpa menampilkan "Loading"
  const fetchLogs = async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await ambilActivityLog();
    if (res.success) setLogs(res.data);
    else if (!silent) setToast({ isOpen: true, type: "error", message: res.message });
    if (!silent) setLoading(false);
  };

  // Data diperbarui otomatis: setiap 30 detik dan setiap kali tab ini dibuka lagi
  useEffect(() => {
    fetchLogs();
    const refresh = () => { if (document.visibilityState === "visible") fetchLogs(true); };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const unique = (key) => [...new Set(logs.map((l) => l[key]))].sort();
  const users = useMemo(() => unique("username"), [logs]);
  const modules = useMemo(() => unique("module"), [logs]);
  const actions = useMemo(() => unique("action"), [logs]);

  const filtered = useMemo(() => {
    let since = null;
    if (fPeriod !== "") {
      since = new Date();
      since.setHours(0, 0, 0, 0);
      const days = Number(fPeriod);
      since.setDate(since.getDate() - (days > 0 ? days - 1 : 0)); // "7 hari" = hari ini + 6 hari sebelumnya
    }
    return logs.filter((l) =>
      (!fUser || l.username === fUser)
      && (!fModule || l.module === fModule)
      && (!fAction || l.action === fAction)
      && (!since || new Date(l.createdAt) >= since));
  }, [logs, fUser, fModule, fAction, fPeriod]);

  const activeFilterCount = [fUser, fModule, fAction, fPeriod].filter(Boolean).length;
  const resetFilter = () => { setFUser(""); setFModule(""); setFAction(""); setFPeriod(""); };

  const today = logs.filter((l) => isToday(l.createdAt));
  const stats = [
    { label: "Aktivitas hari ini", value: today.length, icon: ScrollText, color: "#2563eb", bg: "#eff6ff" },
    { label: "Login hari ini", value: today.filter((l) => l.action === "Login").length, icon: LogIn, color: "#0ea5e9", bg: "#e0f2fe" },
    { label: "Perubahan data hari ini", value: today.filter((l) => ["Tambah", "Edit", "Hapus"].includes(l.action)).length, icon: PencilLine, color: "#f59e0b", bg: "#fef3c7" },
    { label: "Login gagal hari ini", value: today.filter((l) => l.action === "Login Gagal").length, icon: ShieldAlert, color: "#ef4444", bg: "#fee2e2" },
  ];

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col">
          {/* Ringkasan hari ini */}
          <div className="grid grid-cols-4 gap-4 mb-5">
            {stats.map((s) => (
              <div key={s.label} className="bg-white rounded-xl p-4 flex items-center gap-4" style={{ border: "1px solid #e2e8f0" }}>
                <div className="p-2.5 rounded-lg" style={{ background: s.bg }}><s.icon size={18} style={{ color: s.color }} /></div>
                <div>
                  <p className="text-xs font-medium" style={{ color: "#94a3b8" }}>{s.label}</p>
                  <p className="text-xl font-bold" style={{ color: s.label.includes("gagal") && s.value > 0 ? "#ef4444" : "#1e293b" }}>{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Tabel */}
          <div className="bg-white rounded-xl flex flex-col flex-1 min-h-0" style={{ border: "1px solid #e2e8f0" }}>
            {/* Judul */}
            <div className="flex items-center gap-3 px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg" style={{ background: "#eff6ff" }}><ScrollText size={15} style={{ color: "#2563eb" }} /></div>
                <div>
                  <span className="text-sm font-bold" style={{ color: "#1e293b" }}>Activity Log</span>
                  <p className="text-xs" style={{ color: "#94a3b8" }}>Riwayat login dan perubahan data · diperbarui otomatis</p>
                </div>
              </div>
            </div>

            {/* Filter */}
            <div className="flex items-center gap-2 flex-wrap px-6 py-3" style={{ borderBottom: "1px solid #f1f5f9" }}>
              {/* Periode: tombol cepat */}
              <div className="inline-flex rounded-lg p-0.5" style={{ background: "#f1f5f9" }}>
                {PERIODS.map((pr) => (
                  <button key={pr.value} onClick={() => setFPeriod(pr.value)}
                    className="text-xs font-medium px-3 py-1.5 rounded-md transition-all"
                    style={fPeriod === pr.value
                      ? { background: "white", color: "#2563eb", boxShadow: "0 1px 2px rgba(15,23,42,0.08)" }
                      : { background: "transparent", color: "#64748b" }}>
                    {pr.label}
                  </button>
                ))}
              </div>

              <span className="w-px h-5 mx-1" style={{ background: "#e2e8f0" }} />

              <select id="log-user" value={fUser} onChange={(e) => setFUser(e.target.value)}
                className="text-xs px-3 py-1.5 rounded-lg outline-none" style={selectStyle(fUser)}>
                <option value="">Semua User</option>
                {users.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <select id="log-action" value={fAction} onChange={(e) => setFAction(e.target.value)}
                className="text-xs px-3 py-1.5 rounded-lg outline-none" style={selectStyle(fAction)}>
                <option value="">Semua Aktivitas</option>
                {actions.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              <select id="log-module" value={fModule} onChange={(e) => setFModule(e.target.value)}
                className="text-xs px-3 py-1.5 rounded-lg outline-none" style={selectStyle(fModule)}>
                <option value="">Semua Halaman</option>
                {modules.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>

              {activeFilterCount > 0 && (
                <>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: "#eff6ff", color: "#2563eb" }}>
                    {activeFilterCount} filter aktif
                  </span>
                  <button onClick={resetFilter} className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-lg" style={{ color: "#64748b" }}>
                    <X size={12} /> Reset
                  </button>
                </>
              )}
            </div>

            <DataTable
              columns={COLUMNS}
              data={filtered}
              loading={loading}
              onEdit={() => {}}
              onDelete={() => {}}
              color="#2563eb"
              isAdmin={false}
              exportName="Activity Log"
            />
          </div>
        </main>
      </div>
      <Toast isOpen={toast.isOpen} onClose={() => setToast((p) => ({ ...p, isOpen: false }))} type={toast.type} message={toast.message} duration={3000} />
    </div>
  );
}