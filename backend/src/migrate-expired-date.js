/**
 * seed.js — isi ulang database dengan data demo yang rapi.
 *
 * Cara pakai (dari folder backend):
 *   node src/seed.js --yes
 *
 * PERHATIAN: SEMUA data di database dihapus lalu diganti data demo.
 * Sebelum itu, database lama otomatis disalin ke folder backup/.
 *
 * Akun demo:  admin / admin123   (role admin)
 *             staff / staff123   (role user)
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sequelize = require('./config/database');
const User = require('./models/user.model');
const { Brand, SubBrand, Product } = require('./models/master-table.model');
const {
  LeadtimeDelivery, StockIndomaret, ServiceLevelPerformance, StockDistributor, Forecast,
} = require('./models/detail.model');
const { Store, CoverageProduct, StoreProductStatus } = require('./models/coverage.model');

// ---------- Data master ----------
const MASTER = {
  Nivea: {
    'Nivea Body': [
      ['Nivea Body Lotion Extra White 100ml', 1440000, 48],
      ['Nivea Body Lotion Extra White 200ml', 1584000, 24],
      ['Nivea Body Serum Extra Bright 180ml', 1296000, 24],
    ],
    'Nivea Men': [
      ['Nivea Men Facial Foam Acne Oil Clear 100g', 1152000, 48],
      ['Nivea Men Extra White Serum 50ml', 1020000, 24],
    ],
    'Nivea Deodorant': [
      ['Nivea Deo Roll On Extra White 50ml', 1080000, 48],
      ['Nivea Men Deo Roll On Cool Kick 50ml', 1080000, 48],
    ],
    'Nivea Lip Care': [
      ['Nivea Lip Balm Original Care 4.8g', 1296000, 72],
    ],
  },
  Hansaplast: {
    'Hansaplast Plester': [
      ['Hansaplast Plester Elastis isi 10', 720000, 120],
      ['Hansaplast Plester Kain isi 100', 1560000, 24],
    ],
    'Hansaplast Koyo': [
      ['Hansaplast Koyo Panas isi 2', 960000, 120],
    ],
  },
  Eucerin: {
    'Eucerin Face': [
      ['Eucerin Pro Acne Solution Cleansing Gel 200ml', 2880000, 12],
    ],
  },
};
const MT_STORES = ['Luwes Klaten', 'Superindo Klaten', 'Gelael Klaten', 'Mitra Swalayan', 'Kerten Swalayan', 'Pamella Swalayan'];
const GT_STORES = ['Toko Sumber Rejeki', 'Toko Makmur Jaya', 'Toko Berkah', 'Toko Sido Mulyo', 'Toko Lancar', 'Toko Barokah', 'Toko Sri Rejeki', 'Toko Murah Meriah'];
const ACCOUNTS = ['indomaret', 'alfamart'];
const LEADTIME_STATUS = ['Delivered', 'Delivered', 'Delivered', 'Delayed', 'Delayed', 'Cancelled'];

// ---------- Helper ----------
let seed = 20261026; // angka acak yang selalu sama → hasil seed selalu sama
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const between = (min, max) => Math.round(min + rand() * (max - min));
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// 6 bulan terakhir, tanggal 1 tiap bulan (paling lama → terbaru)
const today = new Date();
const MONTHS = Array.from({ length: 6 }, (_, i) => new Date(today.getFullYear(), today.getMonth() - 5 + i, 1, 12));

function backupDatabase() {
  const dbFile = path.resolve('database.sqlite');
  if (!fs.existsSync(dbFile)) return null;
  const dir = path.resolve('backup');
  fs.mkdirSync(dir, { recursive: true });
  const n = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  const stamp = `${n.getFullYear()}${pad(n.getMonth() + 1)}${pad(n.getDate())}-${pad(n.getHours())}${pad(n.getMinutes())}${pad(n.getSeconds())}`;
  const target = path.join(dir, `database-${stamp}.sqlite`);
  fs.copyFileSync(dbFile, target);
  return target;
}

async function main() {
  if (!process.argv.includes('--yes')) {
    console.log('\nScript ini MENGHAPUS SEMUA DATA lalu mengisinya dengan data demo.');
    console.log('Database lama akan dibackup ke folder backup/ terlebih dulu.');
    console.log('\nJalankan dengan:  node src/seed.js --yes\n');
    process.exit(0);
  }

  sequelize.options.logging = false; // sembunyikan log query SQL selama seed
  const backup = backupDatabase();
  console.log(backup ? `[1/5] Backup database → ${backup}` : '[1/5] Belum ada database, backup dilewati');

  await sequelize.sync({ force: true });
  console.log('[2/5] Tabel dibuat ulang');

  // Users
  await User.bulkCreate([
    { username: 'admin', password: await bcrypt.hash('admin123', 10), role: 'admin' },
    { username: 'staff', password: await bcrypt.hash('staff123', 10), role: 'user' },
  ]);

  // Master table
  const products = [];
  for (const [brandName, subs] of Object.entries(MASTER)) {
    const brand = await Brand.create({ name: brandName });
    for (const [subName, items] of Object.entries(subs)) {
      const sub = await SubBrand.create({ name: subName, brandId: brand.id });
      for (const [name, harga, qty] of items) {
        const p = await Product.create({ name, subBrandId: sub.id, hargaPerCarton: harga, qtyPerCarton: qty });
        // trend: pengali penjualan di kuartal terakhir → variasi status Lower / Mid / Upper di Product Performance
        const trend = [0.5, 0.6, 1, 1, 1, 1.7, 1.9][products.length % 7];
        products.push({ id: p.id, brandId: brand.id, subBrandId: sub.id, harga, base: between(30, 90), trend });
      }
    }
  }
  console.log(`[3/5] Master: ${Object.keys(MASTER).length} brand, ${products.length} produk, 2 user`);

  // Key Account (Indomaret & Alfamart)
  const rows = { sl: [], si: [], sd: [], fc: [], lt: [] };
  for (const account of ACCOUNTS) {
    const scale = account === 'indomaret' ? 1 : 0.7;
    for (const p of products) {
      const ids = { brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account };
      MONTHS.forEach((m, idx) => {
        const periodDate = iso(m);
        const inLastQuarter = Math.floor(m.getMonth() / 3) === Math.floor(MONTHS[MONTHS.length - 1].getMonth() / 3);
        const total = Math.round(p.base * scale * (0.85 + idx * 0.05 + rand() * 0.2) * (inLastQuarter ? p.trend : 1));
        const actual = Math.round(total * (0.78 + rand() * 0.21));
        rows.sl.push({ ...ids, periodDate, totalSales: total, actualSales: actual, loseSales: total - actual,
          performance: total ? Number(((actual / total) * 100).toFixed(2)) : 0 });
        const weekly = (total * p.harga) / 4;
        rows.fc.push({ ...ids, periodDate,
          week1: Math.round(weekly * (0.9 + rand() * 0.2)), week2: Math.round(weekly * (0.9 + rand() * 0.2)),
          week3: Math.round(weekly * (0.9 + rand() * 0.2)), week4: Math.round(weekly * (0.9 + rand() * 0.2)) });
      });
      const latest = iso(MONTHS[MONTHS.length - 1]);
      const avg = Math.round(p.base * scale);
      rows.si.push({ ...ids, periodDate: latest, avgL3m: avg, totalValue: avg * p.harga, isActive: rand() > 0.15 });
      const stock = between(5, 120);
      const expiredDate = iso(addDays(today, between(-10, 540))); // sebagian kecil sudah/hampir kedaluwarsa
      rows.sd.push({ ...ids, periodDate: latest, expiredDate, stockQuantity: stock, avgL3m: avg, totalValue: stock * p.harga, lastUpdated: new Date() });
    }
    // 10 pengiriman per akun, sekitar hari ini
    for (let i = 0; i < 10; i++) {
      const p = products[between(0, products.length - 1)];
      const keluar = addDays(today, between(-20, 5));
      const status = LEADTIME_STATUS[between(0, LEADTIME_STATUS.length - 1)];
      rows.lt.push({ brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account,
        qtyOrder: between(10, 80), tanggalKeluarPabrik: iso(keluar), eta: iso(addDays(keluar, between(3, 10))),
        status, notes: status === 'Delayed' ? 'Menunggu armada pengiriman' : null });
    }
  }
  await ServiceLevelPerformance.bulkCreate(rows.sl);
  await Forecast.bulkCreate(rows.fc);
  await StockIndomaret.bulkCreate(rows.si);
  await StockDistributor.bulkCreate(rows.sd);
  await LeadtimeDelivery.bulkCreate(rows.lt);
  console.log(`[4/5] Key Account: ${rows.sl.length} service level, ${rows.fc.length} forecast, ${rows.lt.length} leadtime, ${rows.sd.length} stok`);

  // Modern Trade & General Trade
  let statusCount = 0;
  for (const [type, names, rate] of [['MT', MT_STORES, 0.7], ['GT', GT_STORES, 0.55]]) {
    const stores = await Store.bulkCreate(names.map((name) => ({ name, type })));
    const cps = await CoverageProduct.bulkCreate(products.slice(0, 8).map((p) => ({ type, productId: p.id })));
    const statuses = [];
    for (const st of stores) for (const cp of cps) statuses.push({ storeId: st.id, coverageProductId: cp.id, fulfilled: rand() < rate });
    await StoreProductStatus.bulkCreate(statuses);
    statusCount += statuses.length;
  }
  console.log(`[5/5] Coverage: ${MT_STORES.length} toko MT, ${GT_STORES.length} toko GT, ${statusCount} status`);

  console.log('\nSelesai. Akun demo: admin / admin123 (admin), staff / staff123 (user)\n');
  await sequelize.close();
}

main().catch(async (err) => {
  console.error('\n[ERROR] Seed gagal:', err.message);
  await sequelize.close();
  process.exit(1);
});