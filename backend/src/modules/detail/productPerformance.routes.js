/**
 * productPerformance.routes.js
 * GET /api/detail/product-performance — laporan performa produk per kuartal.
 *
 * Data dihitung OTOMATIS dari Service Level (actualSales, satuan karton):
 *   - Q1–Q4  : jumlah actualSales per kuartal (Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Okt–Des)
 *              Kuartal yang SEDANG BERJALAN ditampilkan "—" (datanya belum lengkap)
 *   - Qty    : jumlah kuartal yang sudah selesai
 *   - Value  : Qty × harga per karton TAHUN itu (riwayat harga tahunan di Master Table)
 *   - Status : year-on-year — kuartal terakhir yang SUDAH SELESAI dibanding
 *              kuartal yang SAMA tahun lalu (musimnya sama, jadi efek Lebaran / akhir tahun tidak bikin status palsu)
 *              contoh: Nov 2026 (Q4 berjalan) → Q3 2026 vs Q3 2025
 *                      Feb 2027 (Q1 berjalan) → Q4 2026 vs Q4 2025
 *
 *              Growth = (Q terakhir selesai − Q yang sama tahun lalu) ÷ Q yang sama tahun lalu × 100%
 *              turun > 33%   → Lower
 *              -33% s/d +33% → Mid
 *              naik > 33%    → Upper
 *              (salah satu kuartal tidak ada data → status null / "—")
 *
 *              Untuk baris tahun lalu: Q4 tahun itu vs Q4 setahun sebelumnya.
 *
 * Query opsional: account (indomaret/alfamart), brandId, subBrandId, year
 * Satu baris = satu produk dalam satu tahun.
 */
const express = require('express');
const router = express.Router();
const auth = require('../../middlewares/auth.middleware');
const { ServiceLevelPerformance } = require('../../models/detail.model');
const { Brand, SubBrand, Product } = require('../../models/master-table.model');
const { loadPriceBook, priceFor } = require('../../utils/productPrice.util');

const THRESHOLD = 33; // persen

const statusFromGrowth = (growth) => {
  if (growth === null) return null;
  if (growth < -THRESHOLD) return 'Lower';
  if (growth > THRESHOLD) return 'Upper';
  return 'Mid';
};

// Nomor urut kuartal lintas tahun: 2026 Q1 → 2026*4+0, 2026 Q4 → 2026*4+3
const qIndex = (year, q) => year * 4 + q;
const qLabel = (idx) => `Q${(idx % 4) + 1} ${Math.floor(idx / 4)}`;

// Kuartal yang sedang berjalan (hari ini)
const runningQuarter = (now = new Date()) => qIndex(now.getFullYear(), Math.floor(now.getMonth() / 3));

/**
 * Hitung growth untuk baris tahun `year`.
 * timeline: Map nomorKuartal → total karton (hanya kuartal yang sudah selesai)
 */
const calcGrowth = (timeline, year, running) => {
  const last = Math.min(qIndex(year, 3), running - 1); // kuartal selesai terakhir untuk tahun ini
  const prevIdx = last - 4;                            // kuartal yang sama, tahun lalu
  const curr = timeline.get(last);
  const prev = timeline.get(prevIdx);
  if (curr === undefined || prev === undefined) return { growth: null, compared: null };
  let growth;
  if (prev === 0) growth = curr > 0 ? 100 : 0;
  else growth = ((curr - prev) / prev) * 100;
  return { growth: Math.round(growth * 10) / 10, compared: `${qLabel(last)} vs ${qLabel(prevIdx)}` };
};

const buildPerformance = (rows, book = null, now = new Date()) => {
  const running = runningQuarter(now);
  const groups = new Map();
  const timelines = new Map(); // productId → Map(nomorKuartal → total) — untuk perbandingan lintas tahun

  for (const r of rows) {
    if (!r.periodDate) continue;
    const year = Number(String(r.periodDate).slice(0, 4));
    const month = Number(String(r.periodDate).slice(5, 7));
    const q = Math.floor((month - 1) / 3); // 0..3
    const idx = qIndex(year, q);
    if (idx >= running) continue; // kuartal berjalan / masa depan → belum dihitung

    const sales = Number(r.actualSales) || 0;
    if (!timelines.has(r.productId)) timelines.set(r.productId, new Map());
    const tl = timelines.get(r.productId);
    tl.set(idx, (tl.get(idx) ?? 0) + sales);

    const key = `${r.productId}-${year}`;
    if (!groups.has(key)) {
      const p = r.product || r.Product;
      groups.set(key, {
        id: key,
        year,
        periodDate: `${year}-01-01`, // dipakai filter Tahun di frontend
        brandId: r.brandId,
        subBrandId: r.subBrandId,
        productId: r.productId,
        brand: r.brand || r.Brand ? { name: (r.brand || r.Brand).name } : null,
        sub_brand: r.sub_brand || r.SubBrand ? { name: (r.sub_brand || r.SubBrand).name } : null,
        product: p ? { name: p.name, hargaPerCarton: Number(p.hargaPerCarton || 0) } : null,
        quarters: [null, null, null, null],
      });
    }
    const g = groups.get(key);
    g.quarters[q] = (g.quarters[q] ?? 0) + sales;
  }

  // Tahun berjalan yang baru masuk Q1 belum punya kuartal selesai → tetap tampilkan barisnya (status dari tahun lalu)
  const runYear = Math.floor(running / 4);
  for (const [productId] of timelines) {
    const prevKey = `${productId}-${runYear - 1}`;
    const key = `${productId}-${runYear}`;
    if (!groups.has(key) && groups.has(prevKey) && running % 4 === 0) {
      const base = groups.get(prevKey);
      groups.set(key, { ...base, product: base.product ? { ...base.product } : null, id: key, year: runYear, periodDate: `${runYear}-01-01`, quarters: [null, null, null, null] });
    }
  }

  return [...groups.values()].map((g) => {
    const qty = g.quarters.reduce((s, v) => s + (v ?? 0), 0);
    if (book && g.product) g.product.hargaPerCarton = priceFor(book, g.productId, g.year); // harga tahun ini
    const { growth, compared } = calcGrowth(timelines.get(g.productId) || new Map(), g.year, running);
    const { quarters, ...rest } = g;
    return {
      ...rest,
      product: g.product ? { ...g.product } : null,
      q1: quarters[0], q2: quarters[1], q3: quarters[2], q4: quarters[3],
      qty,
      value: qty * (g.product?.hargaPerCarton || 0),
      growth,
      compared,
      status: statusFromGrowth(growth),
    };
  });
};

router.get('/', auth, async (req, res) => {
  try {
    const { account, brandId, subBrandId, year } = req.query;
    const where = {};
    if (account) where.account = account;
    if (brandId) where.brandId = parseInt(brandId);
    if (subBrandId) where.subBrandId = parseInt(subBrandId);

    const rows = await ServiceLevelPerformance.findAll({
      where,
      include: [
        { model: Brand, attributes: ['id', 'name'] },
        { model: SubBrand, attributes: ['id', 'name'] },
        { model: Product, attributes: ['id', 'name', 'hargaPerCarton'] },
      ],
    });

    const book = await loadPriceBook();
    let data = buildPerformance(rows.map((r) => r.toJSON()), book);
    if (year) data = data.filter((d) => d.year === Number(year));
    data.sort((a, b) => b.year - a.year || (a.product?.name || '').localeCompare(b.product?.name || ''));

    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;
module.exports.buildPerformance = buildPerformance;