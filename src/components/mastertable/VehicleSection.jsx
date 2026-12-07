/**
 * VehicleSection.jsx — kotak "Armada" di Master Table: daftar truk distributor + kapasitasnya (karton).
 * Dipakai saat membuat / menugaskan surat jalan: 1 truk = 1 SJ aktif, muatan tidak boleh melebihi kapasitas.
 * Kolom Status menunjukkan truk yang sedang jalan beserta muatannya.
 */
import { useEffect, useMemo, useState } from "react";
import { Plus, Edit, Trash2, Truck } from "lucide-react";
import FormVehicle from "../../models/FormVehicle";
import DeleteConfirmation from "../DeleteConfirmation";
import { getVehicles, tambahVehicle, editVehicle, hapusVehicle } from "../../services/trackingService";
import { VEHICLE_TYPES, fillColor } from "../../constants/tracking";

const th = "px-6 py-3 text-left text-[11px] font-bold uppercase tracking-widest";

export default function VehicleSection({ onToast = () => {} }) {
  const [rows, setRows] = useState([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const load = async () => {
    const res = await getVehicles();
    if (res.success) setRows(res.data);
  };
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => rows.filter((r) => !typeFilter || r.type === typeFilter), [rows, typeFilter]);
  const onTrip = rows.filter((r) => r.busy).length;

  const submit = async (form, id) => {
    const res = id ? await editVehicle(id, form) : await tambahVehicle(form);
    onToast(res.message, res.success ? "success" : "error");
    if (res.success) { setFormOpen(false); setEditData(null); load(); }
  };

  const confirmDelete = async () => {
    const res = await hapusVehicle(deleteId);
    onToast(res.message, res.success ? "success" : "error");
    setDeleteId(null);
    if (res.success) load();
  };

  return (
    <div className="bg-white rounded-xl overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Armada (Trucks)</span>
          <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>One truck carries one surat jalan at a time, up to its capacity</p>
        </div>
        <button onClick={() => { setEditData(null); setFormOpen(true); }}
          className="inline-flex items-center gap-2 text-white text-sm font-semibold px-4 py-2 rounded-lg" style={{ background: "#2563eb" }}>
          <Plus size={14} /> Add Truck
        </button>
      </div>

      <div className="px-6 py-3 flex flex-wrap items-center gap-3" style={{ borderBottom: "1px solid #f1f5f9", background: "#f8fafc" }}>
        <div className="flex flex-wrap gap-1.5">
          {["", ...Object.keys(VEHICLE_TYPES)].map((t) => (
            <button key={t || "all"} onClick={() => setTypeFilter(t)} className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={typeFilter === t ? { background: "#2563eb", color: "white" } : { background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>
              {t || "All"}{t && <span className="opacity-70"> ({rows.filter((r) => r.type === t).length})</span>}
            </button>
          ))}
        </div>
        <span className="text-xs ml-auto" style={{ color: "#94a3b8" }}>
          <strong style={{ color: "#2563eb" }}>{rows.length}</strong> trucks · <strong style={{ color: "#d97706" }}>{onTrip}</strong> on a trip
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              <th className={th} style={{ color: "#64748b" }}>Plate</th>
              <th className={th} style={{ color: "#64748b" }}>Type</th>
              <th className={th} style={{ color: "#64748b" }}>Capacity</th>
              <th className={th} style={{ color: "#64748b" }}>Status</th>
              <th className={`${th} text-right`} style={{ color: "#64748b" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={5} className="px-6 py-10 text-center text-sm" style={{ color: "#94a3b8" }}>No trucks yet</td></tr>
            )}
            {shown.map((r) => {
              const t = VEHICLE_TYPES[r.type] || { color: "#64748b", bg: "#f1f5f9", use: "" };
              const fill = r.busy ? Math.round((r.busy.load / r.capacity) * 100) : 0;
              return (
                <tr key={r.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td className="px-6 py-3 text-sm font-semibold whitespace-nowrap" style={{ color: "#1e293b" }}>
                    <span className="inline-flex items-center gap-2"><Truck size={14} style={{ color: t.color }} />{r.plate}</span>
                    {r.notes && <span className="block text-xs font-normal mt-0.5" style={{ color: "#94a3b8" }}>{r.notes}</span>}
                  </td>
                  <td className="px-6 py-3">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: t.bg, color: t.color }}>{r.type}</span>
                    <span className="block text-xs mt-1" style={{ color: "#94a3b8" }}>Usually {t.use}</span>
                  </td>
                  <td className="px-6 py-3 text-sm" style={{ color: "#1e293b" }}>
                    <strong>{r.capacity.toLocaleString("id-ID")}</strong> cartons
                    {VEHICLE_TYPES[r.type] && r.capacity !== VEHICLE_TYPES[r.type].capacity && (
                      <span className="block text-xs" style={{ color: "#94a3b8" }}>default {VEHICLE_TYPES[r.type].capacity.toLocaleString("id-ID")}</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-sm" style={{ minWidth: 200 }}>
                    {r.busy ? (
                      <>
                        <span className="text-xs font-semibold" style={{ color: "#b45309" }}>On a trip · {r.busy.sjNo}</span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#f1f5f9" }}>
                            <div className="h-full rounded-full" style={{ width: `${Math.min(100, fill)}%`, background: fillColor(fill) }} />
                          </div>
                          <span className="text-[11px]" style={{ color: "#64748b" }}>{r.busy.load}/{r.capacity} ({fill}%)</span>
                        </div>
                      </>
                    ) : <span className="text-xs font-semibold" style={{ color: "#059669" }}>Available</span>}
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => { setEditData(r); setFormOpen(true); }} className="p-2 rounded-lg" style={{ color: "#2563eb", background: "#eff6ff" }} title="Edit"><Edit size={14} /></button>
                      <button onClick={() => setDeleteId(r.id)} disabled={!!r.busy} className="p-2 rounded-lg disabled:opacity-30" style={{ color: "#ef4444", background: "#fef2f2" }}
                        title={r.busy ? "On a trip — can't delete" : "Delete"}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FormVehicle isOpen={formOpen} onClose={() => { setFormOpen(false); setEditData(null); }} onSubmit={submit} editData={editData} />
      <DeleteConfirmation isOpen={!!deleteId} item="Truck" onConfirm={confirmDelete} onCancel={() => setDeleteId(null)}
        message="Old surat jalan that used this truck will still show its plate." />
    </div>
  );
}
