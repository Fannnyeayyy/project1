/**
 * productPrice.controller.js
 * Harga per karton per tahun untuk satu produk.
 *
 * GET /api/master-table/product/:id/prices
 *     → [{ year: 2025, hargaPerCarton: 120000 }, ...]
 * PUT /api/master-table/product/:id/prices
 *     body: { prices: [{ year: 2025, hargaPerCarton: 120000 }, ...] }
 *     → daftar lama diganti seluruhnya dengan daftar baru (tahun yang dihapus di form ikut terhapus)
 */
const { Product } = require('../../models/master-table.model');
const repo = require('./master.repository');

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const getPrices = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product tidak ditemukan' });
    res.json({ success: true, data: await repo.findProductPrices(product.id) });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

const savePrices = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product tidak ditemukan' });

    const list = req.body?.prices;
    if (!Array.isArray(list)) return res.status(400).json({ message: 'Format harga tidak valid' });
    if (list.length > 50) return res.status(400).json({ message: 'Maksimal 50 tahun' });

    const seen = new Set();
    const prices = [];
    for (const item of list) {
      const year = Number(item?.year);
      const harga = Number(item?.hargaPerCarton);
      if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
        return res.status(400).json({ message: `Tahun harus antara ${MIN_YEAR}–${MAX_YEAR}` });
      }
      if (!Number.isFinite(harga) || harga < 0) {
        return res.status(400).json({ message: `Harga tahun ${year} tidak valid` });
      }
      if (seen.has(year)) return res.status(400).json({ message: `Tahun ${year} diisi lebih dari sekali` });
      seen.add(year);
      prices.push({ year, hargaPerCarton: harga });
    }

    const data = await repo.replaceProductPrices(product.id, prices);
    res.json({ success: true, message: 'Harga per tahun berhasil disimpan', data });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

module.exports = { getPrices, savePrices };
