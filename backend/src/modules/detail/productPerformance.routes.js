/**
 * productPerformance.routes.js
 * GET /api/detail/product-performance — laporan performa produk per kuartal.
 *
 * Data dihitung OTOMATIS dari Service Level (actualSales, satuan karton):
 *   - Q1–Q4  : jumlah actualSales per kuartal (Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Okt–Des)
 *   - Qty    : Q1 + Q2 + Q3 + Q4
 *   - Value  : Qty × harga per karton TAHUN itu (riwayat harga tahunan di Master Table)
 *   - Status : rata-rata per bulan kuartal terakhir yang terisi dibanding kuartal sebelumnya yang terisi
 *              (pakai rata-rata per bulan supaya kuartal yang baru berjalan 1–2 bulan tetap adil)
 *              turun > 33%  → Lower
 *              -33% s/d +33% → Mid
 *              naik > 33%   → Upper
 *              (kalau baru ada 1 kuartal, status belum bisa dihitung → null)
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

// Bandingkan kuartal terakhir yang terisi dengan kuartal SEBELUMNYA yang juga terisi
// (kuartal tanpa data dilewati, bukan dianggap 0)
const calcGrowth = (quarters, monthCounts) => {
  const filled = quarters.map((v, i) => (v !== null ? i : -1)).filter((i) => i >= 0);
  if (filled.length < 2) return { growth: null, compared: null };
  const last = filled[filled.length - 1];
  const prevIdx = filled[filled.length - 2];
  const curr = quarters[last] / monthCounts[last];       // rata-rata per bulan
  const prev = quarters[prevIdx] / monthCounts[prevIdx];
  let growth;
  if (prev === 0) growth = curr > 0 ? 100 : 0;
  else growth = ((curr - prev) / prev) * 100;
  return { growth: Math.round(growth * 10) / 10, compared: `Q${last + 1} vs Q${prevIdx + 1}` };
};

const buildPerformance = (rows, book = null) => {
  const groups = new Map();
  for (const r of rows) {
    if (!r.periodDate) continue;
    const year = Number(String(r.periodDate).slice(0, 4));
    const month = Number(String(r.periodDate).slice(5, 7));
    const q = Math.floor((month - 1) / 3); // 0..3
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
        months: [new Set(), new Set(), new Set(), new Set()], // bulan yang punya data per kuartal
      });
    }
    const g = groups.get(key);
    g.quarters[q] = (g.quarters[q] ?? 0) + (Number(r.actualSales) || 0);
    g.months[q].add(month);
  }

  return [...groups.values()].map((g) => {
    const qty = g.quarters.reduce((s, v) => s + (v ?? 0), 0);
    if (book && g.product) g.product.hargaPerCarton = priceFor(book, g.productId, g.year); // harga tahun ini
    const { growth, compared } = calcGrowth(g.quarters, g.months.map((m) => m.size || 1));
    const { quarters, months, ...rest } = g;
    return {
      ...rest,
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