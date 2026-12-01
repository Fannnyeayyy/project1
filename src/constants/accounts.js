/**
 * accounts.js
 * Daftar channel penjualan. Semua channel memakai halaman yang sama (pages/Detail.jsx):
 * Leadtime · Stock Distributor · Service Level · Product Performance · Forecast.
 * key = nilai `account` yang disimpan di backend.
 */
export const CHANNELS = [
  { key: "indomaret", label: "Indomaret",     path: "/detail/key-account/indomaret" },
  { key: "alfamart",  label: "Alfamart",      path: "/detail/key-account/alfamart" },
  { key: "mt",        label: "Modern Trade",  path: "/detail/modern-trade" },
  { key: "gt",        label: "General Trade", path: "/detail/general-trade" },
];

export const ACCOUNT_LABEL = Object.fromEntries(CHANNELS.map((c) => [c.key, c.label]));
export const ACCOUNT_PATH  = Object.fromEntries(CHANNELS.map((c) => [c.key, c.path]));
