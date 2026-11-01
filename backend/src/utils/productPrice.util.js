/**
 * productPrice.util.js
 * Menentukan harga per karton sebuah produk untuk TAHUN tertentu.
 *
 * Aturan:
 *   1. Kalau tahun itu punya harga         → pakai harga tahun itu
 *   2. Kalau tidak ada                      → pakai harga tahun terakhir SEBELUMNYA
 *   3. Kalau sama sekali belum ada sebelumnya → pakai harga dasar produk (hargaPerCarton)
 *
 * Contoh harga 2025 = 120.000, 2026 = 128.000, harga dasar = 115.000:
 *   2024 → 115.000 (dasar), 2025 → 120.000, 2026 → 128.000, 2027 → 128.000
 */
const { Product, ProductPrice } = require('../models/master-table.model');

const yearOf = (date) => {
  const y = Number(String(date || '').slice(0, 4));
  return y > 0 ? y : new Date().getFullYear();
};

// Ambil semua harga sekaligus (1 query) → Map productId → { base, years: [{ year, harga }] urut naik }
const loadPriceBook = async () => {
  const [products, prices] = await Promise.all([
    Product.findAll({ attributes: ['id', 'hargaPerCarton'], raw: true }),
    ProductPrice.findAll({ order: [['year', 'ASC']], raw: true }),
  ]);
  const book = new Map(products.map((p) => [p.id, { base: Number(p.hargaPerCarton) || 0, years: [] }]));
  for (const pr of prices) book.get(pr.productId)?.years.push({ year: pr.year, harga: Number(pr.hargaPerCarton) || 0 });
  return book;
};

const priceFor = (book, productId, year) => {
  const entry = book.get(Number(productId));
  if (!entry) return 0;
  let harga = entry.base;
  for (const p of entry.years) {
    if (p.year <= year) harga = p.harga;
    else break;
  }
  return harga;
};

// Harga 1 produk untuk tanggal tertentu (dipakai saat simpan Stock Distributor)
const getPriceForDate = async (productId, date) => {
  const book = await loadPriceBook();
  return priceFor(book, productId, yearOf(date));
};

/**
 * Ganti product.hargaPerCarton di setiap baris dengan harga sesuai tahun di kolom tanggalnya.
 * Frontend (tabel Service Level, Dashboard) tetap membaca product.hargaPerCarton,
 * jadi otomatis memakai harga tahun yang benar tanpa perlu diubah.
 */
const applyYearPrice = async (rows, dateField = 'periodDate') => {
  const book = await loadPriceBook();
  for (const r of rows) {
    const product = r.product || r.Product;
    if (!product) continue;
    const harga = priceFor(book, r.productId, yearOf(r[dateField]));
    if (typeof product.setDataValue === 'function') product.setDataValue('hargaPerCarton', harga);
    else product.hargaPerCarton = harga;
  }
  return rows;
};

module.exports = { yearOf, loadPriceBook, priceFor, getPriceForDate, applyYearPrice };
