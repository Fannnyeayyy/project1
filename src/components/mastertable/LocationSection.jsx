/**
 * LocationSection.jsx
 * Kotak "Locations" di Master Table: daftar Factory / Warehouse / Customer beserta alamatnya.
 * Dipakai sebagai asal & tujuan pengiriman di Order Tracking. Semua aksi (tambah/edit/hapus) ada di sini.
 */
import { useEffect, useMemo, useState } from "react";
import { Plus, Edit, Trash2, Search, MapPin, Phone } from "lucide-react";
import FormLocation from "../../models/FormLocation";
import DeleteConfirmation from "../DeleteConfirmation";
import { getLocations, tambahLocation, editLocation, hapusLocation } from "../../services/trackingService";
import { LOCATION_TYPES, LOCATION_TYPE } from "../../constants/tracking";
import { ACCOUNT_LABEL } from "../../constants/accounts";

const th = "px-6 py-3 text-left text-[11px] font-bold uppercase tracking-widest";

export default function LocationSection({ onToast = () => {} }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const load = async () => {
    const res = await getLocations();
    if (res.success) setRows(res.data);
  };
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    const order = LOCATION_TYPES.map((t) => t.key); // Factory → Warehouse → Customer
    return [...rows].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.name.localeCompare(b.name)).filter((r) =>
      (!typeFilter || r.type === typeFilter) &&
      [r.name, r.address, r.city, r.pic].some((v) => (v || "").toLowerCase().includes(q)));
  }, [rows, search, typeFilter]);

  const submit = async (form, id) => {
    const res = id ? await editLocation(id, form) : await tambahLocation(form);
    onToast(res.message, res.success ? "success" : "error");
    if (res.success) { setFormOpen(false); setEditData(null); load(); }
  };

  const confirmDelete = async () => {
    const res = await hapusLocation(deleteId);
    onToast(res.message, res.success ? "success" : "error");
    setDeleteId(null);
    if (res.success) load();
  };

  return (
    <div className="bg-white rounded-xl overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#64748b" }}>Locations</span>
          <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>Origins & destinations for Order Tracking</p>
        </div>
        <button onClick={() => { setEditData(null); setFormOpen(true); }}
          className="inline-flex items-center gap-2 text-white text-sm font-semibold px-4 py-2 rounded-lg" style={{ background: "#2563eb" }}>
          <Plus size={14} /> Add Location
        </button>
      </div>

      {/* Cari + filter jenis */}
      <div className="px-6 py-3 flex flex-wrap items-center gap-3" style={{ borderBottom: "1px solid #f1f5f9", background: "#f8fafc" }}>
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2" size={14} style={{ color: "#94a3b8" }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, address, city..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg outline-none" style={{ border: "1px solid #e2e8f0", background: "white", color: "#1e293b" }} />
        </div>
        <div className="flex gap-1.5">
          {[{ key: "", label: "All" }, ...LOCATION_TYPES].map((t) => (
            <button key={t.key} onClick={() => setTypeFilter(t.key)} className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={typeFilter === t.key ? { background: "#2563eb", color: "white" } : { background: "white", color: "#64748b", border: "1px solid #e2e8f0" }}>
              {t.label}
            </button>
          ))}
        </div>
        <span className="text-xs ml-auto" style={{ color: "#94a3b8" }}>
          <strong style={{ color: "#2563eb" }}>{shown.length}</strong> of <strong style={{ color: "#2563eb" }}>{rows.length}</strong> shown
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              <th className={th} style={{ color: "#64748b" }}>Name</th>
              <th className={th} style={{ color: "#64748b" }}>Type</th>
              <th className={th} style={{ color: "#64748b" }}>Address</th>
              <th className={th} style={{ color: "#64748b" }}>Contact</th>
              <th className={`${th} text-right`} style={{ color: "#64748b" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={5} className="px-6 py-10 text-center text-sm" style={{ color: "#94a3b8" }}>No locations yet</td></tr>
            )}
            {shown.map((r) => {
              const t = LOCATION_TYPE[r.type] || { label: r.type, color: "#64748b", bg: "#f1f5f9" };
              return (
                <tr key={r.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td className="px-6 py-3 text-sm font-semibold" style={{ color: "#1e293b" }}>{r.name}</td>
                  <td className="px-6 py-3">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: t.bg, color: t.color }}>{t.label}</span>
                    {r.account && <span className="block text-xs mt-1" style={{ color: "#94a3b8" }}>{ACCOUNT_LABEL[r.account]}</span>}
                  </td>
                  <td className="px-6 py-3 text-sm" style={{ color: "#475569" }}>
                    <span className="inline-flex gap-1.5"><MapPin size={14} className="shrink-0 mt-0.5" style={{ color: "#94a3b8" }} />
                      <span>{r.address}{r.city && <strong className="font-semibold">, {r.city}</strong>}</span></span>
                  </td>
                  <td className="px-6 py-3 text-sm" style={{ color: "#475569" }}>
                    {r.pic || "—"}
                    {r.phone && <span className="flex items-center gap-1 text-xs mt-0.5 whitespace-nowrap" style={{ color: "#94a3b8" }}><Phone size={11} />{r.phone}</span>}
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => { setEditData(r); setFormOpen(true); }} className="p-2 rounded-lg" style={{ color: "#2563eb", background: "#eff6ff" }} title="Edit"><Edit size={14} /></button>
                      <button onClick={() => setDeleteId(r.id)} className="p-2 rounded-lg" style={{ color: "#ef4444", background: "#fef2f2" }} title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FormLocation isOpen={formOpen} onClose={() => { setFormOpen(false); setEditData(null); }} onSubmit={submit} editData={editData} />
      <DeleteConfirmation isOpen={!!deleteId} item="Location" onConfirm={confirmDelete} onCancel={() => setDeleteId(null)}
        message="Old shipments that used this location will still show its address." />
    </div>
  );
}
