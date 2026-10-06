import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import Toast from "../components/Toast";
import DeleteConfirmation from "../components/DeleteConfirmation";
import FormTambahStore from "../models/FormTambahStore";
import FormKelolaProduk from "../models/FormKelolaProduk";
import { Search, Plus, Trash2, Check, X, Package, Store, BarChart2, AlertTriangle } from "lucide-react";
import {
  getCoverageStatus, tambahStore, hapusStore,
  tambahCoverageProduct, hapusCoverageProduct, updateStatus
} from "../services/coverageService";
import api from "../services/api";

const CHANNEL = "MT";

export default function ModernTrade() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const isAdmin = ((JSON.parse(localStorage.getItem("user") || "{}").role) || "").toLowerCase() === "admin";

  const [stores, setStores] = useState([]);
  const [coverageProducts, setCoverageProducts] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [masterProducts, setMasterProducts] = useState([]);
  const [subBrands, setSubBrands] = useState([]);

  const [search, setSearch] = useState("");
  const [filterSubBrand, setFilterSubBrand] = useState("");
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
      const [statusRes, prodRes, sbRes] = await Promise.all([
        getCoverageStatus(CHANNEL),
        api.get("/master-table/product/list").catch(() => ({ data: [] })),
        api.get("/master-table/sub-brand/list").catch(() => ({ data: [] })),
      ]);
      if (statusRes?.success) {
        setStores(statusRes.data.stores || []);
        setCoverageProducts(statusRes.data.coverageProducts || []);
        setStatuses(statusRes.data.statuses || []);
      } else {
        showToast("error", statusRes?.message || "Gagal memuat data coverage");
      }
      setMasterProducts(prodRes.data || []);
      setSubBrands(sbRes.data || []);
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
  const totalStores = stores.length;

  // Per-store stats
  const storeStats = useMemo(() => {
    return stores.map(st => {
      const fulfilled = coverageProducts.filter(cp => isFulfilled(st.id, cp.id)).length;
      const gap = totalProducts - fulfilled;
      return { ...st, fulfilled, gap };
    });
  }, [stores, coverageProducts, statuses]);


  const avgFulfillment = useMemo(() => {
    if (!totalStores || !totalProducts) return 0;
    const total = storeStats.reduce((s, st) => s + st.fulfilled, 0);
    return Math.round((total / (totalStores * totalProducts)) * 100);
  }, [storeStats, totalProducts]);

  const avgGap = useMemo(() => {
    if (!totalStores) return 0;
    return Math.round(storeStats.reduce((s, st) => s + st.gap, 0) / totalStores);
  }, [storeStats]);

  const filteredProducts = useMemo(() => {
    let result = coverageProducts;
    if (filterSubBrand) {
      result = result.filter(cp => {
        const p = cp.product || cp.Product;
        const sb = p?.sub_brand || p?.SubBrand;
        return sb?.id === parseInt(filterSubBrand);
      });
    }
    if (search) {
      result = result.filter(cp => {
        const p = cp.product || cp.Product;
        return (p?.name || "").toLowerCase().includes(search.toLowerCase());
      });
    }
    return result;
  }, [coverageProducts, search, filterSubBrand]);

  // Sub brands yang ada di coverage products (biar dropdown relevan)
  const activeSubBrands = useMemo(() => {
    const ids = new Set();
    coverageProducts.forEach(cp => {
      const p = cp.product || cp.Product;
      const sb = p?.sub_brand || p?.SubBrand;
      if (sb?.id) ids.add(sb.id);
    });
    return subBrands.filter(sb => ids.has(sb.id));
  }, [coverageProducts, subBrands]);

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

  // Style header sticky
  const thBase = { color: "#64748b", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" };

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col">

          {/* Stat Cards */}
          <div className="grid grid-cols-4 gap-4 mb-5">
            {[
              { label: "Total Toko", value: totalStores, icon: Store, color: "#2563eb", bg: "#eff6ff" },
              { label: "Total Produk", value: totalProducts, icon: Package, color: "#10b981", bg: "#d1fae5" },
              { label: "Rata-rata Pemenuhan", value: `${avgFulfillment}%`, icon: BarChart2, color: "#f59e0b", bg: "#fef3c7" },
              { label: "Rata-rata Gap", value: avgGap, icon: AlertTriangle, color: "#ef4444", bg: "#fee2e2" },
            ].map((s, i) => (
              <div key={i} className="bg-white rounded-xl p-4 flex items-center gap-4" style={{ border: "1px solid #e2e8f0" }}>
                <div className="p-2.5 rounded-lg" style={{ background: s.bg }}><s.icon size={18} style={{ color: s.color }} /></div>
                <div>
                  <p className="text-xs font-medium" style={{ color: "#94a3b8" }}>{s.label}</p>
                  <p className="text-xl font-bold" style={{ color: s.color === "#ef4444" ? "#ef4444" : "#1e293b" }}>{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Progress Bars */}
          {totalStores > 0 && totalProducts > 0 && (
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-white rounded-xl p-5" style={{ border: "1px solid #e2e8f0" }}>
                <p className="text-sm font-bold mb-3" style={{ color: "#1e293b" }}>Pemenuhan per toko</p>
                <div className="flex flex-col gap-3">
                  {storeStats.map(st => (
                    <div key={st.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: "#1e293b" }}>{st.name}</span>
                        <span className="font-bold" style={{ color: "#1e293b" }}>{st.fulfilled}/{totalProducts}</span>
                      </div>
                      <div className="h-2 rounded-full" style={{ background: "#f1f5f9" }}>
                        <div className="h-2 rounded-full transition-all" style={{
                          width: `${(st.fulfilled / totalProducts) * 100}%`,
                          background: (st.fulfilled / totalProducts) >= 0.6 ? "#2563eb" : "#f59e0b"
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white rounded-xl p-5" style={{ border: "1px solid #e2e8f0" }}>
                <p className="text-sm font-bold mb-3" style={{ color: "#1e293b" }}>Gap produk per toko</p>
                <div className="flex flex-col gap-3">
                  {[...storeStats].sort((a, b) => b.gap - a.gap).map(st => (
                    <div key={st.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: "#1e293b" }}>{st.name}</span>
                        <span className="font-bold" style={{ color: "#ef4444" }}>{st.gap} gap</span>
                      </div>
                      <div className="h-2 rounded-full" style={{ background: "#f1f5f9" }}>
                        <div className="h-2 rounded-full transition-all" style={{
                          width: totalProducts > 0 ? `${(st.gap / totalProducts) * 100}%` : "0%",
                          background: (st.gap / totalProducts) > 0.4 ? "#ef4444" : "#f59e0b"
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Table — rows = produk, columns = toko */}
          <div className="bg-white rounded-xl flex flex-col" style={{ border: "1px solid #e2e8f0" }}>
            <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f1f5f9" }}>
              <div className="flex items-center gap-2">
                <div className="relative w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2" size={13} style={{ color: "#94a3b8" }} />
                  <input type="text" placeholder="Cari produk..." value={search} onChange={e => setSearch(e.target.value)}
                    className="w-full pl-8 pr-4 py-2 text-sm rounded-lg outline-none" style={{ border: "1px solid #e2e8f0", color: "#1e293b" }} />
                </div>
                <select value={filterSubBrand} onChange={e => setFilterSubBrand(e.target.value)}
                  className="text-sm px-3 py-2 rounded-lg outline-none" style={{ border: "1px solid #e2e8f0", color: "#1e293b", minWidth: 160 }}>
                  <option value="">Semua Sub Brand</option>
                  {activeSubBrands.map(sb => <option key={sb.id} value={sb.id}>{sb.name}</option>)}
                </select>
                {(search || filterSubBrand) && (
                  <button onClick={() => { setSearch(""); setFilterSubBrand(""); }}
                    className="text-xs px-2 py-2 rounded-lg" style={{ color: "#94a3b8" }}>
                    <X size={14} />
                  </button>
                )}
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  <button onClick={() => setShowAddStore(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg"
                    style={{ background: "#eff6ff", color: "#2563eb", border: "1px solid #bfdbfe" }}>
                    <Store size={13} /> Kelola Toko
                  </button>
                  <button onClick={() => setShowAddProduct(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg text-white"
                    style={{ background: "#2563eb" }}>
                    <Plus size={13} /> Tambah Produk
                  </button>
                </div>
              )}
            </div>

            {/* Container scroll — tinggi dibatasi agar header tabel bisa sticky */}
            <div className="overflow-auto" style={{ maxHeight: "70vh" }}>
              {loading ? (
                <div className="flex items-center justify-center h-40 text-sm" style={{ color: "#94a3b8" }}>Loading data...</div>
              ) : totalStores === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-sm" style={{ color: "#94a3b8" }}>
                  <Store size={24} style={{ color: "#cbd5e1" }} className="mb-2" />
                  <p>Belum ada toko</p>
                  {isAdmin && <p className="text-xs mt-1">Klik "Kelola Toko" untuk menambahkan</p>}
                </div>
              ) : (
                <table className="w-full text-sm" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
                  <thead>
                    <tr>
                      <th className="text-left px-4 py-3 font-bold sticky left-0 top-0 z-30"
                        style={{ ...thBase, minWidth: 220 }}>
                        Nama Barang
                      </th>
                      {stores.map(st => (
                        <th key={st.id} className="text-center px-3 py-3 font-bold sticky top-0 z-20"
                          style={{ ...thBase, minWidth: 110 }}>
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-xs">{st.name}</span>
                            {isAdmin && (
                              <button onClick={() => setDeleteModal({ open: true, type: "store", id: st.id, label: st.name })}
                                className="text-red-400 hover:text-red-600"><Trash2 size={11} /></button>
                            )}
                          </div>
                        </th>
                      ))}
                      {isAdmin && (
                        <th className="text-center px-4 py-3 font-semibold sticky top-0 z-20" style={thBase}>
                          Aksi
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.length === 0 ? (
                      <tr><td colSpan={totalStores + 2} className="text-center py-8" style={{ color: "#94a3b8" }}>Tidak ada produk ditemukan</td></tr>
                    ) : filteredProducts.map(cp => {
                      const p = cp.product || cp.Product;
                      return (
                        <tr key={cp.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                          <td className="px-4 py-3 font-medium sticky left-0 bg-white z-10" style={{ color: "#1e293b" }}>{p?.name || "—"}</td>
                          {stores.map(st => (
                            <td key={st.id} className="text-center px-3 py-3">
                              <button onClick={() => toggleStatus(st.id, cp.id)}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full transition-all"
                                style={{
                                  background: isFulfilled(st.id, cp.id) ? "#d1fae5" : "#fee2e2",
                                  color: isFulfilled(st.id, cp.id) ? "#10b981" : "#ef4444",
                                  cursor: isAdmin ? "pointer" : "default",
                                }}>
                                {isFulfilled(st.id, cp.id) ? <Check size={14} /> : <X size={14} />}
                              </button>
                            </td>
                          ))}
                          {isAdmin && (
                            <td className="text-center px-4 py-3">
                              <button onClick={() => setDeleteModal({ open: true, type: "product", id: cp.id, label: p?.name })}
                                className="text-red-400 hover:text-red-600"><Trash2 size={14} /></button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ borderTop: "1px solid #e2e8f0", background: "#f8fafc" }}>
                      <td className="px-4 py-3 font-bold sticky left-0 z-10" style={{ color: "#1e293b", background: "#f8fafc" }}>Total terpenuhi</td>
                      {stores.map(st => (
                        <td key={st.id} className="text-center px-3 py-3 font-bold" style={{ color: "#1e293b" }}>
                          {storeStats.find(s => s.id === st.id)?.fulfilled || 0}
                        </td>
                      ))}
                      {isAdmin && <td />}
                    </tr>
                    <tr style={{ borderTop: "1px solid #f1f5f9", background: "#f8fafc" }}>
                      <td className="px-4 py-3 font-bold sticky left-0 z-10" style={{ color: "#ef4444", background: "#f8fafc" }}>Gap produk</td>
                      {stores.map(st => (
                        <td key={st.id} className="text-center px-3 py-3 font-bold" style={{ color: "#ef4444" }}>
                          {storeStats.find(s => s.id === st.id)?.gap || 0}
                        </td>
                      ))}
                      {isAdmin && <td />}
                    </tr>
                  </tfoot>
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