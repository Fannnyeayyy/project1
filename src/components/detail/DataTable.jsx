/**
 * DataTable.jsx
 * Tabel data dengan search, pagination, tombol Edit/Delete, dan Export Excel.
 */
import { useState, useEffect, useMemo } from "react";
import { Search, ChevronLeft, ChevronRight, Edit, Trash2, Download, ArrowUp, ArrowDown, ArrowUpDown, X } from "lucide-react";
import { exportToExcel, toText } from "../../utils/exportExcel";

// Nilai pembanding untuk sort — memakai teks yang tampil di layar,
// tapi "Rp 1.250.000" dan "45" dibandingkan sebagai angka, tanggal ISO sebagai tanggal.
const sortValue = (col, row) => {
  const raw = row[col.key];
  if (col.key === "id" || !col.render) {
    if (typeof raw === "number") return raw;
  }
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) return raw;
  const text = toText(col.render ? col.render(raw, row) : raw);
  const rp = text.match(/^Rp\s?(-?[\d.]+)$/);
  if (rp) return Number(rp[1].replace(/\./g, ""));
  const num = text.replace("%", "");
  if (/^-?\d+(\.\d+)?$/.test(num)) return Number(num);
  return text === "—" ? "" : text.toLowerCase();
};

function DataTable({
  columns,
  data,
  loading,
  onEdit,
  onDelete,
  color,
  isAdmin = true,
  exportName,
  initialSearch = "",
}) {
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const perPage = 7;

  useEffect(() => {
    setPage(1);
  }, [data]);

  const filtered = data.filter((row) => {
    const q = search.toLowerCase();
    const flatMatch = columns.some((col) =>
      String(row[col.key] ?? "")
        .toLowerCase()
        .includes(q),
    );
    const nestedMatch = [
      row.brand?.name,
      row.sub_brand?.name,
      row.product?.name,
    ].some((val) => val && String(val).toLowerCase().includes(q));
    return flatMatch || nestedMatch;
  });
  // Sort: klik header → naik (asc) → turun (desc) → kembali ke urutan awal
  const [sort, setSort] = useState({ key: null, dir: "asc" });
  useEffect(() => {
    setSort({ key: null, dir: "asc" });
  }, [columns]);

  const toggleSort = (key) => {
    setPage(1);
    setSort((s) =>
      s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : { key: null, dir: "asc" },
    );
  };

  const sorted = useMemo(() => {
    if (!sort.key) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const va = sortValue(col, a);
      const vb = sortValue(col, b);
      if (va === "" && vb !== "") return 1; // data kosong selalu di bawah
      if (vb === "" && va !== "") return -1;
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * factor;
      return String(va).localeCompare(String(vb), "id", { numeric: true }) * factor;
    });
  }, [filtered, sort, columns]);

  const totalPages = Math.ceil(sorted.length / perPage);
  const paginated = sorted.slice((page - 1) * perPage, page * perPage);

  const renderPageButtons = () => {
    const pages = [];
    const show = (p) => (
      <button
        key={p}
        onClick={() => setPage(p)}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all"
        style={{
          background: page === p ? color : "white",
          color: page === p ? "white" : "#64748b",
          border: `1px solid ${page === p ? color : "#e2e8f0"}`,
        }}
      >
        {p}
      </button>
    );
    const dots = (key) => (
      <span
        key={key}
        className="w-8 h-8 flex items-center justify-center text-xs"
        style={{ color: "#94a3b8" }}
      >
        ...
      </span>
    );

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(show(i));
    } else {
      pages.push(show(1));
      if (page > 3) pages.push(dots("d1"));
      for (
        let i = Math.max(2, page - 1);
        i <= Math.min(totalPages - 1, page + 1);
        i++
      )
        pages.push(show(i));
      if (page < totalPages - 2) pages.push(dots("d2"));
      pages.push(show(totalPages));
    }
    return pages;
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div
        className="px-6 py-3 flex items-center justify-between"
        style={{ borderBottom: "1px solid #f1f5f9", background: "#f8fafc" }}
      >
        <div className="relative w-64">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2"
            size={13}
            style={{ color: "#94a3b8" }}
          />
          <input
            type="text"
            placeholder="Search data..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-8 pr-8 py-2 text-sm rounded-lg outline-none"
            style={{
              border: `1px solid ${search ? "#93c5fd" : "#e2e8f0"}`,
              background: search ? "#f8fbff" : "white",
              color: "#1e293b",
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => { setSearch(""); setPage(1); }}
              title="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md"
              style={{ color: "#94a3b8" }}
            >
              <X size={13} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs" style={{ color: "#94a3b8" }}>
            <strong style={{ color }}>{filtered.length}</strong> {filtered.length === 1 ? "entry" : "entries"}
          </span>
          <button
            onClick={() => exportToExcel({ columns, data: sorted, fileName: exportName, sheetName: exportName })}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-40"
            style={{ background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" }}
          >
            <Download size={12} /> Export Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto flex-1" style={{ overflowY: "auto" }}>
        {loading ? (
          <div
            className="flex items-center justify-center h-40 text-sm"
            style={{ color: "#94a3b8" }}
          >
            Loading data...
          </div>
        ) : (
          <table
            className="w-full"
            style={{ borderCollapse: "separate", borderSpacing: 0 }}
          >
            <thead>
              <tr
                style={{
                  background: "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                  position: "sticky",
                  top: 0,
                  zIndex: 10,
                }}
              >
                {columns.map((col, idx) => (
                  <th
                    key={`${col.key}-${idx}`}
                    className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-widest whitespace-nowrap"
                    style={{ color: sort.key === col.key ? color : "#64748b", width: col.width || "auto" }}
                    aria-sort={!col.sortable ? undefined : sort.key === col.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                  >
                    {!col.sortable ? (
                      col.label
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 uppercase tracking-widest font-bold"
                        title="Click to sort"
                      >
                        {col.label}
                        {sort.key === col.key ? (
                          sort.dir === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />
                        ) : (
                          <ArrowUpDown size={11} style={{ opacity: 0.35 }} />
                        )}
                      </button>
                    )}
                  </th>
                ))}
                <th
                  className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-widest"
                  style={{ color: "#64748b" }}
                >
                  {isAdmin ? "Action" : ""}
                </th>
              </tr>
            </thead>
            <tbody>
              {paginated.length > 0 ? (
                paginated.map((row, i) => (
                  <tr
                    key={row.id ?? i}
                    style={{ borderBottom: "1px solid #f1f5f9" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#f8fafc")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    {columns.map((col, idx) => (
                      <td
                        key={`${col.key}-${idx}`}
                        className="px-5 py-3.5 text-sm whitespace-nowrap"
                      >
                        {col.render ? (
                          col.render(row[col.key], row)
                        ) : col.key === "id" ? (
                          <span
                            className="text-xs font-mono"
                            style={{ color: "#94a3b8" }}
                          >
                            {String((page - 1) * perPage + i + 1).padStart(
                              2,
                              "0",
                            )}
                          </span>
                        ) : (
                          <span style={{ color: "#1e293b" }}>
                            {row[col.key] ?? "—"}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="px-5 py-3.5">
                      {isAdmin && (
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => onEdit(row)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-all"
                            style={{
                              background: "#eff6ff",
                              color: "#2563eb",
                              border: "1px solid #dbeafe",
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = "#dbeafe")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = "#eff6ff")
                            }
                          >
                            <Edit size={12} /> Edit
                          </button>
                          <button
                            onClick={() => onDelete(row.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-all"
                            style={{
                              background: "#fee2e2",
                              color: "#ef4444",
                              border: "1px solid #fecaca",
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = "#fca5a5")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = "#fee2e2")
                            }
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-5 py-14 text-center text-sm"
                    style={{ color: "#94a3b8" }}
                  >
                    No data available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div
          className="flex items-center justify-between px-6 py-3"
          style={{ borderTop: "1px solid #f1f5f9" }}
        >
          <span className="text-xs" style={{ color: "#94a3b8" }}>
            Page <strong style={{ color: "#1e293b" }}>{page}</strong> of{" "}
            <strong style={{ color: "#1e293b" }}>{totalPages}</strong>
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-all disabled:opacity-40"
              style={{ border: "1px solid #e2e8f0", color: "#64748b" }}
            >
              <ChevronLeft size={14} />
            </button>
            {renderPageButtons()}
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-all disabled:opacity-40"
              style={{ border: "1px solid #e2e8f0", color: "#64748b" }}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;