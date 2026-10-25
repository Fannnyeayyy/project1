/**
 * DataTable.jsx
 * Tabel data dengan search, pagination, tombol Edit/Delete, dan Export Excel.
 */
import { useState, useEffect } from "react";
import { Search, ChevronLeft, ChevronRight, Edit, Trash2, Download } from "lucide-react";
import { exportToExcel } from "../../utils/exportExcel";

function DataTable({
  columns,
  data,
  loading,
  onEdit,
  onDelete,
  color,
  isAdmin = true,
  exportName,
}) {
  const [search, setSearch] = useState("");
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
  const totalPages = Math.ceil(filtered.length / perPage);
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);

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
            className="w-full pl-8 pr-4 py-2 text-sm rounded-lg outline-none"
            style={{
              border: "1px solid #e2e8f0",
              background: "white",
              color: "#1e293b",
            }}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs" style={{ color: "#94a3b8" }}>
            <strong style={{ color }}>{filtered.length}</strong> entri
          </span>
          <button
            onClick={() => exportToExcel({ columns, data: filtered, fileName: exportName, sheetName: exportName })}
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
                    style={{ color: "#64748b", width: col.width || "auto" }}
                  >
                    {col.label}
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
