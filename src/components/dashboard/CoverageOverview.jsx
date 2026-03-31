import { useEffect, useState, useMemo } from "react";
import { getCoverageStatus } from "../../services/coverageService";

export default function CoverageOverview() {
  const [gtData, setGtData] = useState(null);
  const [mtData, setMtData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const [gt, mt] = await Promise.all([getCoverageStatus("GT"), getCoverageStatus("MT")]);
      if (gt.success) setGtData(gt.data);
      if (mt.success) setMtData(mt.data);
      setLoading(false);
    };
    fetch();
  }, []);

  const calc = (data) => {
    if (!data) return { rate: 0, stores: 0, products: 0 };
    const stores = data.stores || [];
    const cps = data.coverageProducts || [];
    const statuses = data.statuses || [];
    const total = stores.length * cps.length;
    if (total === 0) return { rate: 0, stores: stores.length, products: cps.length };
    const fulfilled = statuses.filter(s => s.fulfilled).length;
    return { rate: Math.round((fulfilled / total) * 100), stores: stores.length, products: cps.length };
  };

  const gt = useMemo(() => calc(gtData), [gtData]);
  const mt = useMemo(() => calc(mtData), [mtData]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl px-5 py-4" style={{ border: "1px solid #e2e8f0" }}>
        <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: "#94a3b8" }}>Coverage Overview</p>
        <p className="text-sm" style={{ color: "#94a3b8" }}>Loading...</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl px-5 py-4" style={{ border: "1px solid #e2e8f0" }}>
      <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: "#94a3b8" }}>Coverage Overview</p>
      <div className="grid grid-cols-2 gap-3">
        {/* GT */}
        <div className="rounded-xl p-4" style={{ background: "#eff6ff", border: "1px solid #dbeafe" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#2563eb" }}>General Trade</p>
          <p className="text-2xl font-bold mb-1" style={{ color: "#1e293b" }}>{gt.rate}%</p>
          <p className="text-[11px] mb-2" style={{ color: "#64748b" }}>{gt.stores} toko, {gt.products} produk</p>
          <div style={{ height: 4, background: "#bfdbfe", borderRadius: 99 }}>
            <div style={{ height: 4, width: `${gt.rate}%`, background: "#2563eb", borderRadius: 99, transition: "width 0.5s" }} />
          </div>
        </div>
        {/* MT */}
        <div className="rounded-xl p-4" style={{ background: "#d1fae5", border: "1px solid #a7f3d0" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#10b981" }}>Modern Trade</p>
          <p className="text-2xl font-bold mb-1" style={{ color: "#1e293b" }}>{mt.rate}%</p>
          <p className="text-[11px] mb-2" style={{ color: "#64748b" }}>{mt.stores} toko, {mt.products} produk</p>
          <div style={{ height: 4, background: "#a7f3d0", borderRadius: 99 }}>
            <div style={{ height: 4, width: `${mt.rate}%`, background: "#10b981", borderRadius: 99, transition: "width 0.5s" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
