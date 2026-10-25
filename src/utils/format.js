/**
 * format.js
 * Helper format angka, tanggal, dan nama bulan yang dipakai di banyak halaman.
 */
export const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const fmtRp = (v) => `Rp ${Number(v).toLocaleString("id-ID")}`;
export const fmtDate = (v) =>
  v
    ? new Date(v).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";
