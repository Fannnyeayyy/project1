import React, { useState, useMemo } from "react";
import { X, Trash2, Plus, Search } from "lucide-react";

function FormKelolaProduk({ isOpen, onClose, coverageProducts, availableProducts, onAdd, onRemove }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");

  const filteredAvailable = useMemo(() => {
    if (!searchQuery) return availableProducts;
    return availableProducts.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [availableProducts, searchQuery]);

  const handleAdd = async (productId) => {
    const id = productId || parseInt(selectedProductId);
    if (!id) return;
    await onAdd(id);
    setSelectedProductId("");
    setSearchQuery("");
  };

  const handleClose = () => { onClose(); setSelectedProductId(""); setSearchQuery(""); };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "rgba(0,0,0,0.5)" }} onClick={e => e.target === e.currentTarget && handleClose()}>
      <div className="bg-white rounded-xl shadow-2xl" style={{ border: "1px solid #e2e8f0", width: 460, maxHeight: "80vh", display: "flex", flexDirection: "column" }}>
        <div className="flex items-center justify-between px-6 py-4 flex-shrink-0" style={{ borderBottom: "1px solid #f1f5f9" }}>
          <span className="text-sm font-bold" style={{ color: "#1e293b" }}>Kelola Produk yang Di-track</span>
          <button onClick={handleClose} style={{ color: "#94a3b8" }}><X size={18} /></button>
        </div>

        <div className="p-6 flex flex-col gap-4 overflow-y-auto">
          {/* Produk aktif */}
          {coverageProducts.length > 0 && (
            <div>
              <p className="text-xs font-semibold mb-2" style={{ color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Produk Aktif ({coverageProducts.length})
              </p>
              <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                {coverageProducts.map(cp => {
                  const p = cp.product || cp.Product;
                  return (
                    <div key={cp.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg" style={{ background: "#f8fafc", border: "1px solid #f1f5f9" }}>
                      <span className="text-sm" style={{ color: "#1e293b", flex: 1, marginRight: 8 }}>{p?.name || "—"}</span>
                      <button onClick={() => onRemove(cp.id)}
                        className="p-1 rounded flex-shrink-0 transition-colors" style={{ color: "#94a3b8" }}
                        onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                        onMouseLeave={e => e.currentTarget.style.color = "#94a3b8"}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tambah produk */}
          <div>
            <p className="text-xs font-semibold mb-2" style={{ color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Tambah Produk
            </p>

            {/* Search */}
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2" size={13} style={{ color: "#94a3b8" }} />
              <input type="text" placeholder="Cari produk..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-4 py-2.5 text-sm rounded-lg outline-none"
                style={{ border: "1px solid #e2e8f0", color: "#1e293b" }} />
            </div>

            {/* Product list */}
            {filteredAvailable.length > 0 ? (
              <div className="flex flex-col gap-1 max-h-40 overflow-y-auto rounded-lg" style={{ border: "1px solid #e2e8f0" }}>
                {filteredAvailable.map(p => (
                  <button key={p.id} onClick={() => handleAdd(p.id)}
                    className="flex items-center justify-between px-3 py-2.5 text-sm text-left transition-colors"
                    style={{ color: "#1e293b" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#f0fdf4"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                    <span>{p.name}</span>
                    <Plus size={14} style={{ color: "#10b981", flexShrink: 0 }} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs py-3 text-center" style={{ color: "#94a3b8" }}>
                {availableProducts.length === 0 ? "Semua produk sudah ditambahkan" : "Produk tidak ditemukan"}
              </p>
            )}
          </div>

          {/* Tutup */}
          <div className="flex justify-end pt-2">
            <button onClick={handleClose} className="px-4 py-2 rounded-lg text-sm font-semibold"
              style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
export default FormKelolaProduk;