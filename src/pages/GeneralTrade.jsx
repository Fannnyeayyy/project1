import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import Toast from "../components/Toast";
import DeleteConfirmation from "../components/DeleteConfirmation";
import FormTambahStore from "../models/FormTambahStore";
import FormKelolaProduk from "../models/FormKelolaProduk";
import { Search, Plus, Trash2, Check, X, Package, Store, BarChart2 } from "lucide-react";
import {
  getCoverageStatus, tambahStore, hapusStore,
  tambahCoverageProduct, hapusCoverageProduct, updateStatus
} from "../services/coverageService";
import api from "../services/api";

const CHANNEL = "GT";

export default function GeneralTrade() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const isAdmin = ((JSON.parse(localStorage.getItem("user") || "{}").role) || "").toLowerCase() === "admin";

  const [stores, setStores] = useState([]);
  const [coverageProducts, setCoverageProducts] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [masterProducts, setMasterProducts] = useState([]);

  const [search, setSearch] = useState("");
  const [toast, setToast] = useState({ isOpen: false, type: "success", message: "" });
  const [deleteModal, setDeleteModal] = useState({ open: false, type: null, id: null, label: "" });
  const [showAddStore, setShowAddStore] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);

  const showToast = (type, message) => setToast({ isOpen: true, type, message });

  useEffect(() => {
    if (!localStorage.getItem("token")) { navigate("/login"); return; }
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [statusRes, prodRes] = await Promise.all([
        getCoverageStatus(CHANNEL),
        api.get("/master-table/product/list").catch(() => ({ data: [] })),
      ]);
      if (statusRes?.success) {
        setStores(statusRes.data.stores || []);
        setCoverageProducts(statusRes.data.coverageProducts || []);
        setStatuses(statusRes.data.statuses || []);
      } else {
        showToast("error", statusRes?.message || "Gagal memuat data coverage");
      }
      setMasterProducts(prodRes.data || []);
    } catch (e) {
      showToast("error", "Gagal memuat data. Periksa koneksi ke server.");
    } finally {
      setLoading(false);
    }
  };

  const statusMap = useMemo(() => {
    const map = {};
    statuses.forEach(s => { map[`${s.storeId}-${s.coverageProductId}`] = s.fulfilled; });
    return map;
  }, [statuses]);

  const isFulfilled = (storeId, cpId) => statusMap[`${storeId}-${cpId}`] || false;

  // Optimistic update: centang langsung berubah di layar, baru dikirim ke server.
  // Kalau server gagal, status dikembalikan seperti semula.
  const toggleStatus = async (storeId, cpId) => {
    if (!isAdmin) return;
    const next = !isFulfilled(storeId, cpId);
    const prevStatuses = statuses;
    const exists = statuses.some(s => s.storeId === storeId && s.coverageProductId === cpId);
    setStatuses(exists
      ? statuses.map(s => (s.storeId === storeId && s.coverageProductId === cpId ? { ...s, fulfilled: next } : s))
      : [...statuses, { storeId, coverageProductId: cpId, fulfilled: next }]);

    const res = await updateStatus({ storeId, coverageProductId: cpId, fulfilled: next });
    if (!res?.success) {
      setStatuses(prevStatuses);
      showToast("error", res?.message || "Gagal mengubah status");
    }
  };

  const totalProducts = coverageProducts.length;
  const avgRate = useMemo(() => {
    if (!stores.length || !totalProducts) return 0;
    let total = 0;
    stores.forEach(st => coverageProducts.forEach(cp => { if (isFulfilled(st.id, cp.id)) total++; }));
    return Math.round((total / (stores.length * totalProducts)) * 100);
  }, [stores, coverageProducts, statuses]);

  const filteredStores = useMemo(() => {
    if (!search) return stores;
    return stores.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));
  }, [stores, search]);

  const handleAddStore = async (data) => {
    const res = await tambahStore(data);
    if (res.success) { showToast("success", "Toko berhasil ditambahkan"); setShowAddStore(false); fetchAll(); }
    else showToast("error", res.message);
  };

  const handleAddProduct = async (productId) => {
    const res = await tambahCoverageProduct({ type: CHANNEL, productId });
    if (res.success) { showToast("success", "Produk berhasil ditambahkan"); fetchAll(); }
    else showToast("error", res.message);
  };

  const handleRemoveProduct = async (id) => {
    const res = await hapusCoverageProduct(id);
    if (res.success) { showToast("success", "Produk dihapus"); fetchAll(); }
    else showToast("error", res.message);
  };

  const confirmDelete = async () => {
    const { type, id } = deleteModal;
    const res = type === "store" ? await hapusStore(id) : await hapusCoverageProduct(id);
    if (res.success) { showToast("success", "Berhasil dihapus"); fetchAll(); }
    else showToast("error", res.message);
    setDeleteModal({ open: false, type: null, id: null, label: "" });
  };

  const availableProducts = masterProducts.filter(p => !coverageProducts.some(cp => cp.productId === p.id));
  const getStoreTotal = (storeId) => coverageProducts.filter(cp => isFulfilled(storeId, cp.id)).length;

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col">
         

          {/* Stat Cards */}
          <div className="grid grid-cols-3 gap-4 mb-5">
            {[
              { label: "Total Toko", value: stores.length, icon: Store, color: "#2563eb", bg: "#eff6ff" },
              { label: "Produk Di-track", value: totalProducts, icon: Package, color: "#10b981", bg: "#d1fae5" },
              { label: "Rata-rata Pemerataan", value: `${avgRate}%`, icon: BarChart2, color: "#f59e0b", bg: "#fef3c7" },
            ].map((s, i) => (
              <div key={i} className="bg-white rounded-xl p-4 flex items-center gap-4" style={{ border: "1px solid #e2e8f0" }}>
                <div className="p-2.5 rounded-lg" style={{ background: s.bg }}><s.icon size={18} style={{ color: s.color }} /></div>
                <div>
                  <p className="text-xs font-medium" style={{ color: "#94a3b8" }}>{s.label}</p>
                  <p className="text-xl font-bold" style={{ color: "#1e293b" }}>{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl flex flex-col flex-1 min-h-0" style={{ border: "1px solid #e2e8f0" }}>
            <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2" size={13} style={{ color: "#94a3b8" }} />
                <input type="text" placeholder="Cari toko..." value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-4 py-2 text-sm rounded-lg outline-none" style={{ border: "1px solid #e2e8f0", color: "#1e293b" }} />
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  <button onClick={() => setShowAddProduct(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg"
                    style={{ background: "#f0fdf4", color: "#10b981", border: "1px solid #bbf7d0" }}>
                    <Package size={13} /> Kelola Produk
                  </button>
                  <button onClick={() => setShowAddStore(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg text-white"
                    style={{ background: "#2563eb" }}>
                    <Plus size={13} /> Tambah Toko
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-auto flex-1">
              {loading ? (
                <div className="flex items-center justify-center h-40 text-sm" style={{ color: "#94a3b8" }}>Loading data...</div>
              ) : totalProducts === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-sm" style={{ color: "#94a3b8" }}>
                  <Package size={24} style={{ color: "#cbd5e1" }} className="mb-2" />
                  <p>Belum ada produk yang di-track</p>
                  {isAdmin && <p className="text-xs mt-1">Klik "Kelola Produk" untuk menambahkan</p>}
                </div>
              ) : (
                <table className="w-full text-sm" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc" }}>
                      <th className="text-left px-4 py-3 font-semibold sticky left-0 z-10" style={{ color: "#64748b", minWidth: 180, background: "#f8fafc" }}>Nama Toko</th>
                      {coverageProducts.map(cp => {
                        const p = cp.product || cp.Product;
                        return (
                          <th key={cp.id} className="text-center px-3 py-3 font-medium" style={{ color: "#64748b", minWidth: 110 }}>
                            <span className="text-xs">{p?.name || "—"}</span>
                          </th>
                        );
                      })}
                      <th className="text-center px-4 py-3 font-semibold" style={{ color: "#64748b" }}>Total</th>
                      {isAdmin && <th className="text-center px-4 py-3 font-semibold" style={{ color: "#64748b" }}>Aksi</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStores.length === 0 ? (
                      <tr><td colSpan={totalProducts + 3} className="text-center py-8" style={{ color: "#94a3b8" }}>Tidak ada toko ditemukan</td></tr>
                    ) : filteredStores.map(store => {
                      const total = getStoreTotal(store.id);
                      const allOk = total === totalProducts && totalProducts > 0;
                      return (
                        <tr key={store.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                          <td className="px-4 py-3 font-medium sticky left-0 bg-white z-10" style={{ color: "#1e293b" }}>{store.name}</td>
                          {coverageProducts.map(cp => (
                            <td key={cp.id} className="text-center px-3 py-3">
                              <button onClick={() => toggleStatus(store.id, cp.id)}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full transition-all"
                                style={{
                                  background: isFulfilled(store.id, cp.id) ? "#d1fae5" : "#fee2e2",
                                  color: isFulfilled(store.id, cp.id) ? "#10b981" : "#ef4444",
                                  cursor: isAdmin ? "pointer" : "default",
                                }}>
                                {isFulfilled(store.id, cp.id) ? <Check size={14} /> : <X size={14} />}
                              </button>
                            </td>
                          ))}
                          <td className="text-center px-4 py-3 font-bold" style={{ color: allOk ? "#10b981" : "#ef4444" }}>{total}/{totalProducts}</td>
                          {isAdmin && (
                            <td className="text-center px-4 py-3">
                              <button onClick={() => setDeleteModal({ open: true, type: "store", id: store.id, label: store.name })}
                                className="text-red-400 hover:text-red-600 transition-colors"><Trash2 size={14} /></button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </main>
      </div>

      <FormTambahStore isOpen={showAddStore} onClose={() => setShowAddStore(false)} onSubmit={handleAddStore} type={CHANNEL} />
      <FormKelolaProduk isOpen={showAddProduct} onClose={() => setShowAddProduct(false)}
        coverageProducts={coverageProducts} availableProducts={availableProducts}
        onAdd={handleAddProduct} onRemove={handleRemoveProduct} />

      <DeleteConfirmation isOpen={deleteModal.open} onConfirm={confirmDelete}
        onCancel={() => setDeleteModal({ open: false, type: null, id: null, label: "" })} item={deleteModal.label || "data ini"} />
      <Toast isOpen={toast.isOpen} onClose={() => setToast(p => ({ ...p, isOpen: false }))} type={toast.type} message={toast.message} duration={3000} />
    </div>
  );
}