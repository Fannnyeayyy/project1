/**
 * ShipmentDetail.jsx — panel detail 1 SURAT JALAN di halaman Order Tracking.
 * Isi: tahap, driver & truk, tiap tujuan (ETA, status, penerima) beserta SEMUA SKU-nya (qty SJ, dimuat, diterima,
 * kurang, rusak, % pemenuhan), kerugian & denda, batch FEFO, foto, dan riwayat.
 * Admin: pilih/ganti driver (sebelum SJ diterima), setujui / tolak force majeure, dan batalkan SJ.
 * ETA otomatis H+3. Lewat ETA → merah + alasan driver; hari ke-10 belum check in → batal otomatis
 * (sudah di jalan → Returning sampai driver mengonfirmasi barang kembali).
 */
import { useEffect, useState } from "react";
import { X, MapPin, Phone, AlertTriangle, Ban, Truck, UserCheck, CheckCircle2, ShieldAlert, CalendarClock, Undo2 } from "lucide-react";
import StatusChip from "../detail/StatusChip";
import { StepProgress, Timeline, DirectionTag } from "./TrackingTimeline";
import PhotoGallery from "./PhotoGallery";
import { getTrackingDetail, cancelShipment, assignDriver, getDrivers, decideFM, getVehicles } from "../../services/trackingService";
import {
  LAST_STEP, stepLabel, fullAddress, sjTotals, fmtPct, fmtRp, fmtDay, fmtDateTime, isRunningSJ, isLateSJ,
  todayIso, FM_STATUS, lastLog, VEHICLE_TYPES, fillColor, cutoffOf, lateStopOf, needsDelayReason,
} from "../../constants/tracking";
import { ACCOUNT_LABEL } from "../../constants/accounts";

const th = "px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-right";
const fmtIso = (v) => { const d = new Date(v); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const td = "px-3 py-2 text-sm text-right";

function StopBlock({ stop, items, direction, index, total }) {
  const late = stop.status === "pending" && stop.eta < todayIso();
  const cancelled = stop.status === "cancelled";
  // tiba setelah ETA (untuk yang sudah check in / selesai)
  const arrivedLate = stop.arrivedAt && fmtIso(stop.arrivedAt) > stop.eta;
  const t = sjTotals({ items });
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${cancelled ? "#fbcfe8" : late ? "#fecaca" : "#e2e8f0"}` }}>
      <div className="px-4 py-3 flex flex-wrap items-start justify-between gap-2" style={{ background: "#f8fafc" }}>
        <div className="flex gap-2.5 min-w-0">
          <MapPin size={16} className="shrink-0 mt-0.5" style={{ color: stop.status === "done" ? "#10b981" : "#94a3b8" }} />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>
              {total > 1 ? `Stop ${index + 1} of ${total}` : "Destination"}{stop.account ? ` · ${ACCOUNT_LABEL[stop.account]}` : ""}
            </p>
            <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{stop.destination?.name}</p>
            <p className="text-xs" style={{ color: "#64748b" }}>{fullAddress(stop.destination)}</p>
            {stop.destination?.phone && (
              <p className="text-xs flex items-center gap-1" style={{ color: "#64748b" }}><Phone size={11} /> {stop.destination.pic ? `${stop.destination.pic} · ` : ""}{stop.destination.phone}</p>
            )}
          </div>
        </div>
        <div className="text-right text-xs">
          <p style={{ color: late || arrivedLate ? "#dc2626" : "#475569" }} className="font-semibold">ETA {fmtDay(stop.eta)}{late ? " · late" : arrivedLate ? " · arrived late" : ""}</p>
          <p style={{ color: stop.status === "done" ? "#059669" : stop.status === "arrived" ? "#2563eb" : cancelled ? "#db2777" : "#94a3b8" }} className="font-semibold mt-0.5">
            {stop.status === "done" ? `Done ${fmtDateTime(stop.doneAt)}` : stop.status === "arrived" ? `Arrived ${fmtDateTime(stop.arrivedAt)}` : cancelled ? "Cancelled (over 10 days) — goods go back" : "Not arrived"}
          </p>
          {stop.receivedBy && <p style={{ color: "#64748b" }}>Received by <strong>{stop.receivedBy}</strong></p>}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
              <th className={`${th} text-left`} style={{ color: "#64748b" }}>SKU</th>
              <th className={th} style={{ color: "#64748b" }}>SJ</th>
              <th className={th} style={{ color: "#64748b" }}>Loaded</th>
              <th className={th} style={{ color: "#059669" }}>Received</th>
              <th className={th} style={{ color: "#d97706" }}>Short</th>
              <th className={th} style={{ color: "#dc2626" }}>Damaged</th>
              <th className={th} style={{ color: "#64748b" }}>%</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const pct = it.qtyReceived != null && it.qtyOrder ? (it.qtyReceived / it.qtyOrder) * 100 : null;
              const diffLoad = it.qtyLoaded != null && it.qtyLoaded !== it.qtyOrder;
              const batches = it.stockBatches ? JSON.parse(it.stockBatches) : [];
              return (
                <tr key={it.id} style={{ borderBottom: "1px solid #f8fafc" }}>
                  <td className="px-3 py-2 text-sm" style={{ color: "#1e293b" }}>
                    {it.product?.name}
                    {direction === "inbound" && <span className="block text-[11px]" style={{ color: "#94a3b8" }}>{ACCOUNT_LABEL[it.account]}</span>}
                    {batches.length > 0 && (
                      <span className="block text-[11px]" style={{ color: "#0e7490" }}>FEFO: {batches.map((b) => `${b.qty} exp ${b.expiredDate.slice(0, 7)}`).join(", ")}</span>
                    )}
                  </td>
                  <td className={td} style={{ color: "#1e293b" }}>{it.qtyOrder}</td>
                  <td className={td} style={{ color: diffLoad ? "#d97706" : "#1e293b", fontWeight: diffLoad ? 700 : 400 }}>{it.qtyLoaded ?? "—"}</td>
                  <td className={td} style={{ color: "#059669" }}>{it.qtyReceived ?? "—"}</td>
                  <td className={td} style={{ color: it.qtyShort ? "#d97706" : "#cbd5e1", fontWeight: it.qtyShort ? 700 : 400 }}>{it.qtyShort ?? "—"}</td>
                  <td className={td} style={{ color: it.qtyDamaged ? "#dc2626" : "#cbd5e1", fontWeight: it.qtyDamaged ? 700 : 400 }}>{it.qtyDamaged ?? "—"}</td>
                  <td className={td} style={{ color: pct != null && pct < 100 ? "#c2410c" : "#64748b" }}>{fmtPct(pct)}</td>
                </tr>
              );
            })}
            <tr style={{ background: "#fafafa" }}>
              <td className="px-3 py-2 text-xs font-bold" style={{ color: "#475569" }}>{items.length} SKU</td>
              <td className={`${td} font-bold`}>{t.ordered}</td>
              <td className={`${td} font-bold`}>{t.loaded || "—"}</td>
              <td className={`${td} font-bold`} style={{ color: "#059669" }}>{t.pct != null ? t.received : "—"}</td>
              <td className={`${td} font-bold`} style={{ color: "#d97706" }}>{t.short || "—"}</td>
              <td className={`${td} font-bold`} style={{ color: "#dc2626" }}>{t.damaged || "—"}</td>
              <td className={`${td} font-bold`}>{fmtPct(t.pct)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Stat = ({ label, value, tone = "#1e293b", sub }) => (
  <div className="rounded-lg p-3" style={{ background: "#f8fafc" }}>
    <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>{label}</p>
    <p className="text-lg font-bold" style={{ color: tone }}>{value}</p>
    {sub && <p className="text-[11px]" style={{ color: "#94a3b8" }}>{sub}</p>}
  </div>
);
const inp = { border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 10px", fontSize: 14, width: "100%", outline: "none", background: "white" };

export default function ShipmentDetail({ id, refreshKey = 0, isAdmin, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [panel, setPanel] = useState(null); // "cancel" | "assign" | "fmReject"
  const [reason, setReason] = useState("");
  const [assign, setAssign] = useState({ driverId: "", vehicleId: "" });
  const [vehicles, setVehicles] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    setData(null); setPanel(null); setReason(""); setError("");
  }, [id]);
  useEffect(() => {
    if (!id) return;
    getTrackingDetail(id).then((r) => r.success && setData(r.data));
  }, [id, refreshKey]);
  useEffect(() => {
    if (isAdmin && panel === "assign") { // selalu baru: status sibuk driver / truk bisa berubah
      getDrivers().then((r) => r.success && setDrivers(r.data));
      getVehicles().then((r) => r.success && setVehicles(r.data));
    }
  }, [isAdmin, panel]);

  if (!id) return null;

  const t = sjTotals(data);
  const late = isLateSJ(data);
  const lateStop = lateStopOf(data);
  const waitingReason = data ? needsDelayReason(data) : false;
  const lastReason = lastLog(data, "lateReason");
  const fm = FM_STATUS[data?.fmStatus];
  const fmLog = lastLog(data, "fm");
  const problem = [...(data?.logs || [])].reverse().find((l) => l.event === "issue" || l.event === "eta" || l.event === "lateReason");

  const run = async (fn) => {
    setSaving(true);
    const res = await fn();
    setSaving(false);
    if (!res.success) return setError(res.message);
    setData(res.data); setPanel(null); setError("");
    onChanged?.(res.message);
  };
  const doCancel = () => (reason.trim() ? run(() => cancelShipment(id, reason.trim())) : setError("Write the reason"));
  const doFm = (approve) => {
    if (!approve && !reason.trim()) return setError("Write why it is rejected");
    run(() => decideFM(id, approve, reason.trim()));
  };
  const doAssign = () => {
    if (!assign.driverId) return setError("Choose a driver");
    if (!assign.vehicleId) return setError("Choose a truck");
    run(() => assignDriver(id, { driverId: parseInt(assign.driverId), vehicleId: parseInt(assign.vehicleId) }));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(15,23,42,0.45)" }} onClick={onClose}>
      <div className="bg-white w-full max-w-3xl h-full overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between px-6 py-4 sticky top-0 bg-white z-10" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <div className="min-w-0">
            {data && <DirectionTag direction={data.direction} />}
            <p className="text-lg font-bold mt-1" style={{ color: "#1e293b" }}>{data?.sjNo || "Loading..."}</p>
            {data && (
              <p className="text-xs" style={{ color: "#64748b" }}>
                {t.skus} SKU · {t.ordered} cartons · {data.stops.length > 1 ? `multi-drop, ${data.stops.length} stops` : "1 destination"} · departs {fmtDay(data.departDate)}
              </p>
            )}
          </div>
          <button onClick={onClose} style={{ color: "#94a3b8" }}><X size={20} /></button>
        </div>

        {data && (
          <div className="p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip value={data.status} />
              <span className="text-xs" style={{ color: "#64748b" }}>Step {data.trackingStep}/{LAST_STEP} · {stepLabel(data.trackingStep)}</span>
              {late && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#fee2e2", color: "#dc2626" }}>PAST ETA</span>}
              {data.autoCancelled && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#fce7f3", color: "#be185d" }}>AUTO-CANCELLED</span>}
              {fm && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: fm.bg, color: fm.color }}>{fm.short}</span>}
            </div>

            <StepProgress step={data.trackingStep} cancelled={data.status === "Cancelled"} />

            {/* Batal otomatis: truk sedang membawa barang balik */}
            {data.status === "Returning" && (
              <div className="flex gap-2 p-3 rounded-lg text-sm" style={{ background: "#fdf2f8", color: "#9d174d" }}>
                <Undo2 size={16} className="shrink-0 mt-0.5" />
                <span>
                  <strong>Auto-cancelled — returning to the {data.direction === "inbound" ? "factory" : "warehouse"}.</strong> Not delivered within 10 days of departure.
                  The driver and truck stay busy until the driver confirms the goods are back{data.direction === "outbound" ? "; then they go back into stock" : ""}.
                </span>
              </div>
            )}

            {/* Masih jalan: batas waktu & alasan telat */}
            {isRunningSJ(data) && (
              <div className="flex gap-2 p-3 rounded-lg text-xs" style={lateStop ? { background: "#fef2f2", color: "#b91c1c" } : { background: "#f8fafc", color: "#64748b" }}>
                <CalendarClock size={15} className="shrink-0 mt-0.5" />
                <span>
                  {lateStop
                    ? <><strong>Past ETA {fmtDay(lateStop.eta)}</strong> · {waitingReason ? "waiting for the driver's reason" : <>reason: <em>{lastReason?.note?.split(": ").slice(1).join(": ") || lastReason?.note}</em></>} · </>
                    : <>Departed {fmtDay(data.departDate)} · ETA +3 days · </>}
                  auto-cancelled on <strong>{fmtDay(cutoffOf(data))}</strong> if not checked in.
                </span>
              </div>
            )}

            {data.status === "Delayed" && (problem || data.notes) && (
              <div className="flex gap-2 p-3 rounded-lg text-sm" style={{ background: "#fef2f2", color: "#b91c1c" }}>
                {problem?.event === "eta" ? <CalendarClock size={16} className="shrink-0 mt-0.5" /> : <AlertTriangle size={16} className="shrink-0 mt-0.5" />}
                <span>{problem ? <><strong>{problem.label}</strong> by {problem.username} · {fmtDateTime(problem.createdAt)}<br />{problem.note}</> : data.notes}</span>
              </div>
            )}

            {/* Force majeure: driver mengajukan → admin memutuskan */}
            {fm && (
              <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: fm.bg, border: `1px solid ${fm.color}33` }}>
                <div className="flex gap-2 text-sm" style={{ color: fm.color }}>
                  <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                  <span>
                    <strong>{fm.label}</strong>
                    {data.fmStatus === "approved" && " — this delay is not counted in the driver's on-time KPI"}
                    <span className="block mt-0.5" style={{ color: "#334155" }}>{data.fmReason}</span>
                    {fmLog && data.fmStatus !== "requested" && fmLog.note && <span className="block text-xs mt-0.5" style={{ color: "#64748b" }}>{fmLog.username}: {fmLog.note}</span>}
                  </span>
                </div>
                {isAdmin && data.fmStatus === "requested" && panel !== "fmReject" && (
                  <div className="flex gap-2">
                    <button onClick={() => { setPanel("fmReject"); setReason(""); setError(""); }} className="flex-1 py-2 rounded-lg text-sm font-semibold"
                      style={{ background: "white", color: "#475569", border: "1px solid #cbd5e1" }}>Reject</button>
                    <button onClick={() => doFm(true)} disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                      style={{ background: "#7c3aed" }}>{saving ? "Saving..." : "Approve force majeure"}</button>
                  </div>
                )}
                {panel === "fmReject" && (
                  <div className="flex flex-col gap-2">
                    <textarea value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }} rows={2} maxLength={500}
                      placeholder="Why is it not force majeure? (e.g. normal traffic, the driver's own fault)" className="w-full rounded-lg p-2.5 text-sm outline-none" style={{ border: "1px solid #cbd5e1" }} />
                    {error && <p className="text-xs font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
                    <div className="flex gap-2">
                      <button onClick={() => setPanel(null)} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>Back</button>
                      <button onClick={() => doFm(false)} disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#475569" }}>
                        {saving ? "Saving..." : "Reject"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Asal + driver */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl p-4 flex gap-2.5" style={{ border: "1px solid #e2e8f0" }}>
                <MapPin size={16} className="shrink-0 mt-0.5" style={{ color: "#94a3b8" }} />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>From</p>
                  <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{data.origin?.name}</p>
                  <p className="text-xs" style={{ color: "#64748b" }}>{fullAddress(data.origin)}</p>
                </div>
              </div>
              <div className="rounded-xl p-4 flex gap-2.5" style={{ border: `1px solid ${data.driver ? "#e2e8f0" : "#fde68a"}`, background: data.driver ? "white" : "#fffbeb" }}>
                <Truck size={16} className="shrink-0 mt-0.5" style={{ color: data.driver ? "#94a3b8" : "#d97706" }} />
                <div className="flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#94a3b8" }}>Driver & Truck</p>
                  {data.driver ? (
                    <>
                      <p className="text-sm font-semibold" style={{ color: "#1e293b" }}>{data.driver.username}</p>
                      <p className="text-xs" style={{ color: "#64748b" }}>
                        {data.vehicle ? `${data.vehicle.type} ${data.vehicle.plate}` : data.vehiclePlate || "—"}{data.checkerName ? ` · verified with ${data.checkerName}` : ""}
                      </p>
                    </>
                  ) : <p className="text-sm font-semibold" style={{ color: "#b45309" }}>No driver yet</p>}
                  {/* Keterisian truk: muatan SJ ÷ kapasitas truk */}
                  {data.vehicle && (() => {
                    const load = (data.items || []).reduce((a, x) => a + x.qtyOrder, 0);
                    const pct = Math.round((load / data.vehicle.capacity) * 100);
                    return (
                      <div className="mt-1.5">
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#f1f5f9" }}>
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: fillColor(pct) }} />
                        </div>
                        <p className="text-[11px] mt-0.5" style={{ color: "#94a3b8" }}>{load.toLocaleString("id-ID")} / {data.vehicle.capacity.toLocaleString("id-ID")} cartons · {pct}% full</p>
                      </div>
                    );
                  })()}
                  {isAdmin && isRunningSJ(data) && data.trackingStep === 1 && panel !== "assign" && (
                    <button onClick={() => { setPanel("assign"); setAssign({ driverId: data.driverId || "", vehicleId: data.vehicleId || "" }); setError(""); }}
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "#2563eb" }}>
                      <UserCheck size={13} /> {data.driver ? "Change driver" : "Assign driver"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {panel === "assign" && (
              <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "#eff6ff", border: "1px solid #bfdbfe" }}>
                <p className="text-sm font-semibold" style={{ color: "#1e40af" }}>Assign driver — the driver will see this SJ and accept it</p>
                <div className="grid grid-cols-2 gap-2">
                  <select value={assign.driverId} onChange={(e) => setAssign((a) => ({ ...a, driverId: e.target.value }))} style={inp}>
                    <option value="">Choose driver</option>
                    {/* 1 driver = 1 surat jalan: driver yang sedang memegang SJ lain tidak bisa dipilih */}
                    {drivers.map((d) => {
                      const busy = d.busy && d.busy.id !== data.id;
                      return <option key={d.id} value={d.id} disabled={busy}>{d.username}{busy ? ` — busy (${d.busy.sjNo})` : ""}</option>;
                    })}
                  </select>
                  {/* Truk dari Master Trucks: yang sedang jalan atau terlalu kecil untuk muatan SJ ini tidak bisa dipilih */}
                  {(() => {
                    const load = (data.items || []).reduce((a, x) => a + x.qtyOrder, 0);
                    return (
                      <select value={assign.vehicleId} onChange={(e) => setAssign((a) => ({ ...a, vehicleId: e.target.value }))} style={inp}>
                        <option value="">Choose truck ({load.toLocaleString("id-ID")} ctn)</option>
                        {Object.keys(VEHICLE_TYPES).map((type) => {
                          const list = vehicles.filter((v) => v.type === type);
                          return list.length ? (
                            <optgroup key={type} label={type}>
                              {list.map((v) => {
                                const busy = v.busy && v.busy.id !== data.id;
                                const small = v.capacity < load;
                                return (
                                  <option key={v.id} value={v.id} disabled={busy || small}>
                                    {v.plate} · {v.capacity.toLocaleString("id-ID")} ctn{busy ? ` — busy (${v.busy.sjNo})` : small ? " — too small" : ""}
                                  </option>
                                );
                              })}
                            </optgroup>
                          ) : null;
                        })}
                      </select>
                    );
                  })()}
                </div>
                {drivers.length > 0 && drivers.every((d) => d.busy && d.busy.id !== data.id) && (
                  <p className="text-xs font-semibold" style={{ color: "#b45309" }}>Every driver is holding another surat jalan. Wait until one finishes.</p>
                )}
                {error && <p className="text-xs font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
                <div className="flex gap-2">
                  <button onClick={() => setPanel(null)} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>Back</button>
                  <button onClick={doAssign} disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#2563eb" }}>{saving ? "Saving..." : "Assign"}</button>
                </div>
              </div>
            )}

            {/* Ringkasan pemenuhan */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Fulfillment" value={fmtPct(t.pct)} tone={t.pct != null && t.pct < 100 ? "#c2410c" : "#059669"} sub={t.pct != null ? `${t.received} of ${t.ordered} cartons` : "after unloading"} />
              <Stat label="Short" value={t.short || 0} tone={t.short ? "#d97706" : "#1e293b"} sub="driver's responsibility" />
              <Stat label="Damaged" value={t.damaged || 0} tone={t.damaged ? "#dc2626" : "#1e293b"} sub="counted as lose sales" />
              <Stat label="Driver penalty" value={data.penalty ? fmtRp(data.penalty) : "—"} tone={data.penalty ? "#dc2626" : "#1e293b"}
                sub={data.lossValue ? `loss ${fmtRp(data.lossValue)}${data.penalty ? " · 10%" : " · under Rp1M"}` : "10% if loss > Rp1M"} />
            </div>

            {/* Tujuan & SKU */}
            <div className="flex flex-col gap-3">
              {data.stops.map((s, i) => (
                <StopBlock key={s.id} stop={s} index={i} total={data.stops.length} direction={data.direction}
                  items={data.items.filter((it) => it.stopId === s.id)} />
              ))}
            </div>

            <PhotoGallery logs={data.logs} />

            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#64748b" }}>Timeline</p>
              <Timeline logs={data.logs} />
            </div>

            {isAdmin && isRunningSJ(data) && data.trackingStep < 6 && panel !== "cancel" && (
              <button onClick={() => { setPanel("cancel"); setError(""); }} className="w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2"
                style={{ color: "#ef4444", border: "1px solid #fecaca", background: "white" }}>
                <Ban size={15} /> Cancel Surat Jalan
              </button>
            )}
            {panel === "cancel" && (
              <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
                <p className="text-sm" style={{ color: "#b91c1c" }}>
                  All {t.skus} SKU in this SJ will be cancelled.
                  {data.direction === "outbound" && data.stockApplied && " The cartons already taken go back to the warehouse stock."}
                </p>
                <textarea value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }} rows={2} maxLength={500}
                  placeholder="Reason for cancelling" className="w-full rounded-lg p-2.5 text-sm outline-none" style={{ border: "1px solid #fecaca" }} />
                {error && <p className="text-xs font-semibold" style={{ color: "#ef4444" }}>{error}</p>}
                <div className="flex gap-2">
                  <button onClick={() => setPanel(null)} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>Back</button>
                  <button onClick={doCancel} disabled={saving} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#ef4444" }}>
                    {saving ? "Cancelling..." : "Confirm Cancel"}
                  </button>
                </div>
              </div>
            )}
            {data.completedAt && (
              <p className="text-xs flex items-center gap-1.5" style={{ color: "#059669" }}><CheckCircle2 size={14} /> Completed {fmtDateTime(data.completedAt)}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}