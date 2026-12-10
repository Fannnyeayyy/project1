/**
 * NeedsAttention.jsx
 * Panel di Dashboard yang mengumpulkan hal-hal yang perlu ditindaklanjuti:
 *   1. Stok yang sudah / hampir kedaluwarsa (≤ 30 hari)     → Stock Distributor
 *   2. Produk berstatus Lower (penjualan turun > 33% YoY)   → Product Performance
 *   3. Pengiriman bermasalah                                 → Order Tracking / Leadtime Delivery
 *        - surat jalan (Sell In & Sell Out) yang Delayed atau sudah lewat ETA tapi belum selesai
 *        - leadtime tanpa driver yang Delayed dalam 60 hari terakhir
 * Klik salah satu baris untuk membuka tab terkait di halaman Key Account.
 *
 * Data leadtime diambil dari Dashboard (props), stok & product performance diambil sendiri.
 */
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router";
import { AlertTriangle, CalendarClock, TrendingDown, Truck, CheckCircle2, ChevronRight } from "lucide-react";
import { getStockDistributor, getProductPerformance } from "../../services/detailService";
import { getShipments } from "../../services/trackingService";
import { DIRECTION, LAST_STEP, stepLabel, currentStop } from "../../constants/tracking";
import { CHANNELS, ACCOUNT_LABEL, ACCOUNT_PATH } from "../../constants/accounts";

const EXPIRY_DAYS = 30;      // stok dianggap perlu perhatian kalau expire ≤ 30 hari lagi
const DELAY_WINDOW = 60;     // pengiriman Delayed yang ETA-nya dalam 60 hari terakhir / ke depan
const MAX_ITEMS = 4;         // baris yang ditampilkan per kartu

// Selisih hari dari hari ini (tanggal "YYYY-MM-DD" dibaca sebagai tanggal lokal)
const daysFromToday = (dateStr) => {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(y, m - 1, d) - today) / 86400000);
};
const fmtShortDate = (dateStr) =>
  new Date(`${String(dateStr).slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const productName = (r) => (r.product || r.Product)?.name || "—";

function Section({ icon, color, bg, title, subtitle, count, items, emptyText, onViewAll }) {
  const Icon = icon;
  return (
    <div className="flex flex-col rounded-xl p-4" style={{ border: "1px solid #f1f5f9", background: "#fcfdfe" }}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg flex-shrink-0" style={{ background: bg }}><Icon size={15} style={{ color }} /></div>
          <div>
            <p className="text-sm font-bold leading-tight" style={{ color: "#1e293b" }}>{title}</p>
            <p className="text-[11px]" style={{ color: "#94a3b8" }}>{subtitle}</p>
          </div>
        </div>
        <span className="text-lg font-bold leading-none" style={{ color: count > 0 ? color : "#cbd5e1" }}>{count}</span>
      </div>

      {count === 0 ? (
        <div className="flex-1 flex items-center justify-center gap-1.5 py-6 text-xs font-medium" style={{ color: "#10b981" }}>
          <CheckCircle2 size={14} /> {emptyText}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 flex-1">
          {items.slice(0, MAX_ITEMS).map((it) => (
            <button key={it.key} onClick={it.onClick}
              className="w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-lg transition-all"
              style={{ background: "white", border: "1px solid #f1f5f9" }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#bfdbfe"; e.currentTarget.style.background = "#f8fbff"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#f1f5f9"; e.currentTarget.style.background = "white"; }}>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "#1e293b" }}>{it.title}</p>
                <p className="text-[11px] truncate" style={{ color: "#94a3b8" }}>{it.meta}</p>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
                style={{ background: it.tagBg, color: it.tagColor }}>{it.tag}</span>
            </button>
          ))}
        </div>
      )}

      {count > 0 && (
        <button onClick={onViewAll} className="mt-3 inline-flex items-center justify-center gap-1 text-xs font-semibold py-1.5 rounded-lg"
          style={{ color: "#2563eb", background: "#eff6ff" }}>
          {count > MAX_ITEMS ? `View all ${count}` : "Open"} <ChevronRight size={13} />
        </button>
      )}
    </div>
  );
}

const isoDaysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export default function NeedsAttention({ leadtimes = [], loading = false }) {
  const navigate = useNavigate();
  const [stock, setStock] = useState([]);
  const [performance, setPerformance] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Stock Distributor sama untuk semua channel → cukup ambil satu; Product Performance per channel
      const [sd, ot, ...pp] = await Promise.all([
        getStockDistributor({ account: "indomaret" }),
        getShipments({ from: isoDaysAgo(60) }), // surat jalan 60 hari terakhir (Order Tracking)
        ...CHANNELS.map((c) => getProductPerformance({ account: c.key })),
      ]);
      if (!alive) return;
      setShipments(ot?.success ? ot.data : []);
      setStock(sd?.success ? sd.data : []);
      setPerformance(CHANNELS.flatMap((c, i) =>
        pp[i]?.success ? pp[i].data.map((r) => ({ ...r, account: c.key })) : []));
      setFetching(false);
    })();
    return () => { alive = false; };
  }, []);

  // search: nama produk → kolom search di tabel tujuan langsung terisi, jadi barisnya langsung ketemu
  const open = (account, tab, search = "") => navigate(ACCOUNT_PATH[account] || ACCOUNT_PATH.indomaret, { state: { tab, search } });

  // 1. Stok kedaluwarsa / hampir kedaluwarsa
  const expiring = useMemo(() => stock
    .map((r) => ({ r, days: daysFromToday(r.expiredDate) }))
    .filter((x) => x.days !== null && x.days <= EXPIRY_DAYS)
    .sort((a, b) => a.days - b.days)
    .map(({ r, days }) => ({
      key: `sd-${r.id}`,
      title: productName(r),
      meta: `${r.stockQuantity} cartons · expires ${fmtShortDate(r.expiredDate)}`,
      tag: days < 0 ? "Expired" : days === 0 ? "Today" : `${days} days left`,
      tagBg: days <= 7 ? "#fee2e2" : "#fef3c7",
      tagColor: days <= 7 ? "#dc2626" : "#b45309",
      onClick: () => open("indomaret", "stock_distributor", productName(r)),
    })), [stock]);

  // 2. Produk Lower di tahun terbaru yang punya status
  const declining = useMemo(() => {
    const years = performance.filter((r) => r.status).map((r) => r.year);
    const latest = years.length ? Math.max(...years) : null;
    return performance
      .filter((r) => r.year === latest && r.status === "Lower")
      .sort((a, b) => a.growth - b.growth)
      .map((r) => ({
        key: `pp-${r.account}-${r.id}`,
        account: r.account,
        title: productName(r),
        meta: `${ACCOUNT_LABEL[r.account]} · ${r.compared}`,
        tag: `▼ ${r.growth}%`,
        tagBg: "#fee2e2",
        tagColor: "#dc2626",
        onClick: () => open(r.account, "product_performance", productName(r)),
      }));
  }, [performance]);

  // 3. Pengiriman bermasalah
  //   a. ber-driver (Order Tracking): Delayed, atau belum selesai padahal ETA sudah lewat
  //   b. leadtime lama tanpa driver: Delayed dengan ETA 60 hari terakhir / ke depan
  const delayed = useMemo(() => {
    const tracked = shipments
      .filter((n) => n.status === "On Process" || n.status === "Delayed" || n.status === "Returning")
      .map((n) => ({ n, stop: currentStop(n) || (n.status === "Returning" ? (n.stops || []).find((s) => s.status === "cancelled") : null) }))
      .map(({ n, stop }) => ({ n, stop, days: daysFromToday(stop?.eta) }))
      .filter((x) => x.n.status !== "On Process" || (x.days !== null && x.days < 0))
      .map(({ n, stop, days }) => ({
        days,
        key: `sj-${n.id}`,
        title: `${n.sjNo} · ${(n.items || []).length} SKU`,
        meta: `${DIRECTION[n.direction]?.arrow || ""} ${stop?.destination?.name || "—"}${n.stops?.length > 1 ? ` (+${n.stops.length - 1} stops)` : ""} · ${n.driver?.username || "no driver"} · ${n.trackingStep}/${LAST_STEP} ${stepLabel(n.trackingStep)}`
          + (n.status === "Delayed" && n.notes ? ` · ${n.notes}` : ""),
        tag: n.status === "Returning" ? "Auto-cancelled · returning" : days < 0 ? `${-days} day${days < -1 ? "s" : ""} late` : n.status === "Delayed" ? "Issue reported" : "Due today",
        tagBg: n.status === "Returning" ? "#fce7f3" : days < 0 ? "#fee2e2" : "#fef3c7",
        tagColor: n.status === "Returning" ? "#be185d" : days < 0 ? "#dc2626" : "#b45309",
        onClick: () => navigate("/order-tracking", { state: { openId: n.id } }),
      }));
    const manual = leadtimes
      .filter((r) => !r.deliveryNote && r.status === "Delayed")
      .map((r) => ({ r, days: daysFromToday(r.eta) }))
      .filter((x) => x.days !== null && x.days >= -DELAY_WINDOW)
      .map(({ r, days }) => ({
        days,
        key: `lt-${r.id}`,
        title: productName(r),
        meta: `${ACCOUNT_LABEL[r.account] || "—"} · ETA ${fmtShortDate(r.eta)}${r.notes ? ` · ${r.notes}` : ""}`,
        tag: days < 0 ? `${-days} days late` : days === 0 ? "Due today" : `ETA in ${days} days`,
        tagBg: days < 0 ? "#fee2e2" : "#fef3c7",
        tagColor: days < 0 ? "#dc2626" : "#b45309",
        onClick: () => open(r.account || "indomaret", "leadtime", productName(r)),
      }));
    // Yang ber-driver didahulukan (masih bisa ditindaklanjuti), lalu yang paling telat
    return [...tracked.sort((a, b) => a.days - b.days), ...manual.sort((a, b) => a.days - b.days)];
  }, [shipments, leadtimes]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = expiring.length + declining.length + delayed.length;
  const busy = loading || fetching;

  return (
    <div className="bg-white rounded-xl" style={{ border: "1px solid #e2e8f0" }}>
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: "#fef3c7" }}><AlertTriangle size={15} style={{ color: "#d97706" }} /></div>
          <div>
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Needs Attention</span>
            <p className="text-xs" style={{ color: "#94a3b8" }}>Items that need follow-up · click an item to open it</p>
          </div>
        </div>
        {!busy && (
          <span className="text-xs font-semibold px-3 py-1 rounded-full"
            style={total > 0 ? { background: "#fee2e2", color: "#dc2626" } : { background: "#d1fae5", color: "#059669" }}>
            {total > 0 ? `${total} item${total > 1 ? "s" : ""}` : "All clear"}
          </span>
        )}
      </div>

      {busy ? (
        <div className="py-10 text-center text-sm" style={{ color: "#94a3b8" }}>Loading...</div>
      ) : (
        <div className="grid grid-cols-3 gap-4 p-5">
          <Section
            icon={CalendarClock} color="#d97706" bg="#fef3c7"
            title="Expiring Stock" subtitle={`Expired or expiring within ${EXPIRY_DAYS} days`}
            count={expiring.length} items={expiring} emptyText="No stock close to expiry"
            onViewAll={() => open("indomaret", "stock_distributor")}
          />
          <Section
            icon={TrendingDown} color="#dc2626" bg="#fee2e2"
            title="Declining Products" subtitle="Status Lower (sales down > 33% vs last year)"
            count={declining.length} items={declining} emptyText="No declining products"
            onViewAll={() => open(declining[0]?.account || "indomaret", "product_performance")}
          />
          <Section
            icon={Truck} color="#ef4444" bg="#fee2e2"
            title="Shipment Problems" subtitle="Delayed, or past ETA and not finished"
            count={delayed.length} items={delayed} emptyText="No shipment problems"
            onViewAll={() => (delayed[0]?.key.startsWith("sj-") ? navigate("/order-tracking") : open("indomaret", "leadtime"))}
          />
        </div>
      )}
    </div>
  );
}