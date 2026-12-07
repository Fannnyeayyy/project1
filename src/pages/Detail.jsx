import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import DeleteConfirmation from "../components/DeleteConfirmation";
import Toast from "../components/Toast";
import FormLeadtime from "../models/FormLeadtime";
import StockCard from "../components/detail/StockCard";
import FormServiceLevel from "../models/FormServiceLevel";
import FormStockDistributor from "../models/FormStockDistributor";
import FormForecast from "../models/FormForecast";
import DataTable from "../components/detail/DataTable";
import FilterBar from "../components/detail/FilterBar";
import SummaryCards from "../components/detail/SummaryCards";
import { DETAIL_COLUMNS } from "../components/detail/detailColumns";
import { Truck, Gauge, BarChart2, Package, TrendingUp, Plus, ScrollText } from "lucide-react";
import {
  getLeadtime,
  tambahLeadtime,
  editLeadtime,
  hapusLeadtime,
  getProductPerformance,
  getServiceLevel,
  tambahServiceLevel,
  editServiceLevel,
  hapusServiceLevel,
  getStockDistributor,
  tambahStockDistributor,
  editStockDistributor,
  hapusStockDistributor,
  getForecast,
  tambahForecast,
  editForecast,
  hapusForecast,
} from "../services/detailService";
import api from "../services/api";
import { ACCOUNT_LABEL } from "../constants/accounts";

function Detail({ account = "indomaret" }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();
  // Tab awal bisa dikirim dari halaman lain (misalnya panel Needs Attention di Dashboard)
  const [activeTab, setActiveTab] = useState(location.state?.tab || "leadtime");
  const [stockCard, setStockCard] = useState(null); // { productId, name } → Kartu Stok terbuka
  // Pencarian awal dari Dashboard (nama produk) — hanya dipakai di tab yang dibuka pertama kali
  const [jumpSearch, setJumpSearch] = useState(location.state?.search || "");
  const selectTab = (key) => { setActiveTab(key); setJumpSearch(""); };
  const navigate = useNavigate();

  const [brands, setBrands] = useState([]);
  const [subBrands, setSubBrands] = useState([]);
  const [products, setProducts] = useState([]);

  const [filterBrand, setFilterBrand] = useState("");
  const [filterSubBrand, setFilterSubBrand] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [loading, setLoading] = useState(false);
  const isAdmin =
    (
      JSON.parse(localStorage.getItem("user") || "{}").role || ""
    ).toLowerCase() === "admin";

  // Data mentah dari server (semua periode). Filter Bulan/Tahun disaring di browser → ganti periode langsung tampil
  const [raw, setRaw] = useState({ lt: [], pp: [], sl: [], sd: [], fc: [] });

  const [formOpen, setFormOpen] = useState({
    leadtime: false,
    serviceLevel: false,
    stockDistributor: false,
    forecast: false,
  });
  const [editData, setEditData] = useState({
    leadtime: null,
    serviceLevel: null,
    stockDistributor: null,
    forecast: null,
  });
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    id: null,
    type: null,
  });
  const [toast, setToast] = useState({
    isOpen: false,
    type: "success",
    message: "",
  });

  const showToast = (type, message) =>
    setToast({ isOpen: true, type, message });
  const closeToast = () => setToast((prev) => ({ ...prev, isOpen: false }));

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }
    api
      .get("/master-table/")
      .then((r) => setBrands(r.data))
      .catch(() => {});
    api
      .get("/master-table/sub-brand/list")
      .then((r) => setSubBrands(r.data))
      .catch(() => {});
    api
      .get("/master-table/product/list")
      .then((r) => setProducts(r.data))
      .catch(() => {});
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const filters = { account };
      if (filterBrand) filters.brandId = filterBrand;
      if (filterSubBrand) filters.subBrandId = filterSubBrand;
      const [lt, pp, sl, sd, fc] = await Promise.all([
        getLeadtime(filters),
        getProductPerformance(filters),
        getServiceLevel(filters),
        getStockDistributor(filters),
        getForecast(filters),
      ]);
      setRaw({ lt: lt.data || [], pp: pp.data || [], sl: sl.data || [], sd: sd.data || [], fc: fc.data || [] });
    } catch {
      showToast("error", "Failed to load data. Check your connection to the server.");
    } finally {
      setLoading(false);
    }
  };

  // Ambil ulang dari server hanya kalau channel / brand / sub brand berubah
  useEffect(() => {
    fetchAll();
  }, [filterBrand, filterSubBrand, account]); // eslint-disable-line react-hooks/exhaustive-deps

  // Saring per periode (Bulan / Tahun) di browser
  const { leadtime, productPerformance, serviceLevel, stockDistributor, forecast } = useMemo(() => {
    const matchPeriod = (dateStr) => {
      if (!dateStr) return true;
      if (filterYear && filterMonth) return dateStr.startsWith(`${filterYear}-${String(filterMonth).padStart(2, "0")}`);
      if (filterYear) return dateStr.startsWith(filterYear);
      if (filterMonth) return parseInt(dateStr.slice(5, 7)) === parseInt(filterMonth);
      return true;
    };
    return {
      leadtime: raw.lt.filter((r) => matchPeriod(r.eta || r.tanggalKeluarPabrik)),
      // Product Performance per tahun: hanya ikut filter Tahun (filter Bulan tidak berlaku)
      productPerformance: raw.pp.filter((r) => !filterYear || String(r.year) === String(filterYear)),
      serviceLevel: raw.sl.filter((r) => matchPeriod(r.periodDate)),
      stockDistributor: raw.sd.filter((r) => matchPeriod(r.periodDate)),
      forecast: raw.fc.filter((r) => matchPeriod(r.periodDate)),
    };
  }, [raw, filterMonth, filterYear]);

  // Pilihan Tahun & Bulan di filter = yang benar-benar ada datanya
  const { availableYears, availableMonths } = useMemo(() => {
    const dates = [...raw.lt, ...raw.sl, ...raw.sd, ...raw.fc]
      .map((r) => r.periodDate || r.eta || r.tanggalKeluarPabrik)
      .filter(Boolean);
    return {
      availableYears: [...new Set(dates.map((d) => d.slice(0, 4)))].sort().reverse(),
      availableMonths: [...new Set(dates.map((d) => parseInt(d.slice(5, 7))))].sort((a, b) => a - b),
    };
  }, [raw]);

  const filteredSubBrands = filterBrand
    ? subBrands.filter((sb) => sb.brandId === parseInt(filterBrand))
    : subBrands;
  const activeFilterCount = [filterBrand, filterSubBrand, filterMonth, filterYear].filter(Boolean).length;

  const resetFilter = () => {
    setFilterBrand("");
    setFilterSubBrand("");
    setFilterMonth("");
    setFilterYear("");
  };

  const openAdd = (type) => {
    setEditData((p) => ({ ...p, [type]: null }));
    setFormOpen((p) => ({ ...p, [type]: true }));
  };
  const openEdit = (type, row) => {
    setEditData((p) => ({ ...p, [type]: row }));
    setFormOpen((p) => ({ ...p, [type]: true }));
  };
  const closeForm = (type) => {
    setFormOpen((p) => ({ ...p, [type]: false }));
    setEditData((p) => ({ ...p, [type]: null }));
  };
  const openDelete = (type, id) => setDeleteModal({ open: true, id, type });
  const closeDelete = () =>
    setDeleteModal({ open: false, id: null, type: null });

  const makeSubmit = (type, addFn, editFn, label) => async (data, id) => {
    const payload = { ...data, account };
    const result = id ? await editFn(id, payload) : await addFn(payload);
    if (result.success) {
      // Stock Distributor: produk + expire date sama → stok masuk ke batch yang sudah ada
      const msg = result.data?.merged
        ? "Stock added to the existing batch with the same expire date"
        : id ? `${label} updated!` : `${label} added!`;
      showToast("success", msg);
      closeForm(type);
      fetchAll();
    } else showToast("error", result.message);
  };

  const confirmDelete = async () => {
    const { id, type } = deleteModal;
    const fnMap = {
      leadtime: hapusLeadtime,
      serviceLevel: hapusServiceLevel,
      stockDistributor: hapusStockDistributor,
      forecast: hapusForecast,
    };
    const result = await fnMap[type](id);
    if (result.success) {
      showToast("success", "Data deleted successfully!");
      fetchAll();
    } else showToast("error", result.message);
    closeDelete();
  };

  const tabs = [
    {
      key: "leadtime",
      label: "Leadtime Delivery",
      icon: Truck,
      color: "#2563eb",
      bg: "#eff6ff",
      data: leadtime,
      onAdd: () => openAdd("leadtime"),
      onEdit: (r) => openEdit("leadtime", r),
      onDelete: (id) => openDelete("leadtime", id),
      columns: DETAIL_COLUMNS.leadtime,
    },
    {
      key: "stock_distributor",
      label: "Stock Distributor",
      icon: Package,
      color: "#f59e0b",
      bg: "#fef3c7",
      data: stockDistributor,
      onAdd: () => openAdd("stockDistributor"),
      onEdit: (r) => openEdit("stockDistributor", r),
      onDelete: (id) => openDelete("stockDistributor", id),
      // Nama produk bisa diklik → Kartu Stok (riwayat keluar-masuk), untuk admin & staff
      columns: DETAIL_COLUMNS.stock_distributor.map((c) => c.key !== "product" ? c : {
        ...c,
        render: (_, r) => (
          <button onClick={() => setStockCard({ productId: r.productId, name: r.product?.name })}
            title="Open Stock Card (in/out history)"
            className="inline-flex items-center gap-1.5 text-left hover:underline" style={{ color: "#1e293b" }}>
            {r.product?.name ?? "—"}
            <ScrollText size={13} data-export-skip style={{ color: "#d97706" }} />
          </button>
        ),
      }),
    },
    {
      key: "service_level",
      label: "Service Level",
      icon: BarChart2,
      color: "#7c3aed",
      bg: "#ede9fe",
      data: serviceLevel,
      onAdd: () => openAdd("serviceLevel"),
      onEdit: (r) => openEdit("serviceLevel", r),
      onDelete: (id) => openDelete("serviceLevel", id),
      columns: DETAIL_COLUMNS.service_level,
    },
    {
      key: "product_performance",
      label: "Product Performance Status",
      icon: Gauge,
      color: "#10b981",
      bg: "#d1fae5",
      data: productPerformance,
      readOnly: true, // dihitung otomatis dari Service Level, tidak bisa ditambah/diubah manual
      columns: DETAIL_COLUMNS.product_performance,
    },
    {
      key: "forecast",
      label: "Forecast",
      icon: TrendingUp,
      color: "#0ea5e9",
      bg: "#e0f2fe",
      data: forecast,
      onAdd: () => openAdd("forecast"),
      onEdit: (r) => openEdit("forecast", r),
      onDelete: (id) => openDelete("forecast", id),
      columns: DETAIL_COLUMNS.forecast,
    },
  ];

  const current = tabs.find((t) => t.key === activeTab);

  return (
    <div className="flex h-screen" style={{ background: "#f1f5f9" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto px-7 py-6 flex flex-col">
          {/* Summary Cards */}
          <SummaryCards tabs={tabs} activeTab={activeTab} onSelect={selectTab} />

          {/* Table Card */}
          <div
            className="bg-white rounded-xl flex flex-col flex-1 min-h-0"
            style={{ border: "1px solid #e2e8f0" }}
          >
            <div
              className="flex items-center justify-between px-6 py-4"
              style={{ borderBottom: "1px solid #f1f5f9" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="p-2 rounded-lg"
                  style={{ background: current.bg }}
                >
                  <current.icon size={15} style={{ color: current.color }} />
                </div>
                <div>
                  <span
                    className="text-sm font-bold"
                    style={{ color: "#1e293b" }}
                  >
                    {current.label}
                  </span>
                  <p className="text-xs" style={{ color: "#94a3b8" }}>
                    {current.data.length} total entries
                    {current.readOnly && " · calculated automatically from Service Level"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <FilterBar
                  filterBrand={filterBrand} setFilterBrand={setFilterBrand}
                  filterSubBrand={filterSubBrand} setFilterSubBrand={setFilterSubBrand}
                  filterMonth={filterMonth} setFilterMonth={setFilterMonth}
                  filterYear={filterYear} setFilterYear={setFilterYear}
                  brands={brands}
                  filteredSubBrands={filteredSubBrands}
                  availableMonths={availableMonths}
                  availableYears={availableYears}
                  activeFilterCount={activeFilterCount}
                  onReset={resetFilter}
                  color={current.color}
                  bg={current.bg}
                />
                {isAdmin && !current.readOnly && (
                  <button
                    onClick={current.onAdd}
                    className="inline-flex items-center gap-2 text-white text-xs font-semibold px-3 py-2 rounded-lg"
                    style={{ background: current.color }}
                  >
                    <Plus size={13} /> Add
                  </button>
                )}
              </div>
            </div>
            <DataTable
              key={current.key}
              initialSearch={jumpSearch}
              columns={current.columns}
              data={current.data}
              loading={loading}
              onEdit={current.onEdit}
              onDelete={current.onDelete}
              color={current.color}
              isAdmin={isAdmin && !current.readOnly}
              exportName={`${current.label} ${ACCOUNT_LABEL[account] || account}`}
            />
          </div>
        </main>
      </div>

      <StockCard product={stockCard} onClose={() => setStockCard(null)} />
      <FormLeadtime
        isOpen={formOpen.leadtime}
        onClose={() => closeForm("leadtime")}
        onSubmit={makeSubmit(
          "leadtime",
          tambahLeadtime,
          editLeadtime,
          "Leadtime",
        )}
        onError={(msg) => showToast("error", msg)}
        editData={editData.leadtime}
        brands={brands}
        subBrands={subBrands}
        products={products}
      />
      <FormServiceLevel
        isOpen={formOpen.serviceLevel}
        onClose={() => closeForm("serviceLevel")}
        onSubmit={makeSubmit(
          "serviceLevel",
          tambahServiceLevel,
          editServiceLevel,
          "Service Level",
        )}
        onError={(msg) => showToast("error", msg)}
        editData={editData.serviceLevel}
        brands={brands}
        subBrands={subBrands}
        products={products}
      />
      <FormStockDistributor
        isOpen={formOpen.stockDistributor}
        onClose={() => closeForm("stockDistributor")}
        onSubmit={makeSubmit(
          "stockDistributor",
          tambahStockDistributor,
          editStockDistributor,
          "Stock Distributor",
        )}
        onError={(msg) => showToast("error", msg)}
        editData={editData.stockDistributor}
        brands={brands}
        subBrands={subBrands}
        products={products}
      />
      <FormForecast
        isOpen={formOpen.forecast}
        onClose={() => closeForm("forecast")}
        onSubmit={makeSubmit(
          "forecast",
          tambahForecast,
          editForecast,
          "Forecast",
        )}
        onError={(msg) => showToast("error", msg)}
        editData={editData.forecast}
        brands={brands}
        subBrands={subBrands}
        products={products}
      />
      <DeleteConfirmation
        isOpen={deleteModal.open}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
        item="this data"
      />
      <Toast
        isOpen={toast.isOpen}
        onClose={closeToast}
        type={toast.type}
        message={toast.message}
        duration={3000}
      />
    </div>
  );
}

export default Detail;