import { useNavigate } from "react-router";
import { BarChart2, Package, Truck, TrendingUp, ArrowRight, ShieldCheck } from "lucide-react";
import BrandMark from "../components/BrandMark";
import { APP_NAME, APP_VERSION, COMPANY, CHANNELS } from "../constants/brand";

const FEATURES = [
  {
    Icon: BarChart2,
    title: "Real-time Dashboard",
    desc: "Sales, lose sales, service level, and brand performance in one view — plus a list of items that need attention.",
  },
  {
    Icon: Truck,
    title: "Tracking Leadtime",
    desc: "Track every shipment from the factory to the distributor warehouse: delivered, delayed, or cancelled.",
  },
  {
    Icon: Package,
    title: "Stock Management",
    desc: "Distributor stock per batch with expire dates, ordered First Expired, First Out (FEFO).",
  },
  {
    Icon: TrendingUp,
    title: "Forecast & Analytics",
    desc: "Weekly sales forecast and product performance compared with the same quarter last year.",
  },
];

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#f8fafc" }}>

      {/* Navbar */}
      <nav className="flex items-center justify-between px-12 py-5 bg-white" style={{ borderBottom: "1px solid #e2e8f0" }}>
        <BrandMark />
        <button
          onClick={() => navigate("/login")}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "#2563eb" }}
        >
          Sign In <ArrowRight size={14} />
        </button>
      </nav>

      {/* Hero */}
      <section className="flex flex-col items-center justify-center text-center px-6 py-24">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold mb-6"
          style={{ background: "#eff6ff", color: "#2563eb", border: "1px solid #bfdbfe" }}>
          <ShieldCheck size={13} /> Internal System — {COMPANY}
        </div>
        <h1 className="text-5xl font-bold mb-5 leading-tight" style={{ color: "#0f172a", maxWidth: 640 }}>
          Sales &amp; Distribution Monitoring
        </h1>
        <p className="text-lg mb-6" style={{ color: "#64748b", maxWidth: 560 }}>
          One place to monitor deliveries, distributor stock, service level, and sales forecasts
          for every channel {COMPANY} serves.
        </p>
        <div className="flex flex-wrap justify-center gap-2 mb-10">
          {CHANNELS.map((c) => (
            <span key={c} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white" style={{ color: "#475569", border: "1px solid #e2e8f0" }}>
              {c}
            </span>
          ))}
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate("/login")}
            className="flex items-center gap-2 px-7 py-3 rounded-xl text-sm font-semibold text-white"
            style={{ background: "#2563eb" }}
          >
            Go to Dashboard <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {/* Features */}
      <section className="px-12 pb-24">
        <div className="grid grid-cols-4 gap-5 max-w-5xl mx-auto">
          {FEATURES.map(({ Icon, title, desc }) => (
            <div key={title} className="bg-white rounded-2xl p-6" style={{ border: "1px solid #e2e8f0" }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
                style={{ background: "#eff6ff" }}>
                <Icon size={20} style={{ color: "#2563eb" }} />
              </div>
              <p className="text-sm font-bold mb-2" style={{ color: "#1e293b" }}>{title}</p>
              <p className="text-xs leading-relaxed" style={{ color: "#94a3b8" }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto py-5 text-center text-xs" style={{ color: "#cbd5e1", borderTop: "1px solid #f1f5f9" }}>
        © {new Date().getFullYear()} {COMPANY} · {APP_NAME} {APP_VERSION}. Internal use only.
      </footer>

    </div>
  );
}