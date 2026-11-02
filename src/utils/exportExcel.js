/**
 * exportExcel.js
 * Export data tabel ke file .xlsx — isinya sama persis dengan yang tampil di layar
 * (pakai fungsi `render` tiap kolom), tapi angka rupiah disimpan sebagai angka
 * supaya bisa dijumlah di Excel.
 */
import * as XLSX from "xlsx";

// Ambil teks dari hasil render (string, angka, atau elemen React)
export const toText = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(toText).join("");
  if (node.props) {
    if (node.props["data-export-skip"]) return ""; // mis. teks tooltip, tidak ikut diexport / dipakai sort
    if (typeof node.type === "function") return toText(node.type(node.props));
    return toText(node.props.children);
  }
  return "";
};

// "Rp 1.250.000" -> 1250000 ; "45" -> 45 ; selain itu tetap teks
const toCell = (text) => {
  const rp = text.match(/^Rp\s?(-?[\d.]+)$/);
  if (rp) return { v: Number(rp[1].replace(/\./g, "")), t: "n", z: '"Rp" #,##0' };
  if (/^-?\d+(\.\d+)?$/.test(text)) return { v: Number(text), t: "n" };
  return { v: text === "—" ? "" : text, t: "s" };
};

export const exportToExcel = ({ columns, data, fileName = "data", sheetName = "Data" }) => {
  const header = columns.map((c) => ({ v: c.label, t: "s" }));
  const rows = data.map((row, i) =>
    columns.map((col) => {
      if (col.key === "id") return { v: i + 1, t: "n" };
      const out = col.render ? col.render(row[col.key], row) : row[col.key];
      return toCell(toText(out));
    }),
  );

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws["!cols"] = columns.map((c, ci) => ({
    wch: Math.min(40, Math.max(String(c.label).length, ...rows.map((r) => String(r[ci].v).length)) + 2),
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const tanggal = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${fileName}_${tanggal}.xlsx`);
};