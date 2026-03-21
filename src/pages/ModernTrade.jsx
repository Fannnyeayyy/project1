import { useState } from "react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { Construction } from "lucide-react";

export default function ModernTrade() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col">
          <div className="mb-6">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "#1e293b" }}>
              Modern Trade Independent
            </h1>
            <p className="text-sm mt-0.5" style={{ color: "#94a3b8" }}>
              Data operasional Modern Trade Independent
            </p>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="inline-flex p-4 rounded-2xl mb-4" style={{ background: "#eff6ff" }}>
                <Construction size={40} style={{ color: "#2563eb" }} />
              </div>
              <h2 className="text-lg font-bold mb-1" style={{ color: "#1e293b" }}>
                Coming Soon
              </h2>
              <p className="text-sm" style={{ color: "#94a3b8" }}>
                Halaman ini sedang dalam pengembangan
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
