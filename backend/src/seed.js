/**
 * seed.js — isi ulang database dengan data demo PT Tiga Mutiara Prima.
 *
 * Cara pakai (dari folder backend, backend dalam keadaan mati):
 *   node src/seed.js --yes
 *
 * PERHATIAN: SEMUA data di database dihapus lalu diganti data di bawah.
 * Sebelum itu, database lama otomatis disalin ke folder backup/.
 *
 * Sumber data:
 *   - Master (2 brand, 11 sub brand, 77 produk, harga & isi per karton) dan
 *     daftar produk wajib Modern Trade & General Trade → data asli dari Data_Channel.xlsx (seed SQL lama)
 *   - Harga per tahun (2 tahun lalu, tahun lalu, tahun ini) → harga tahun ini = harga asli,
 *     tahun-tahun sebelumnya dihitung mundur dengan kenaikan bervariasi (ada yang naik tajam / turun)
 *   - Service Level, Forecast, Leadtime, Stock Distributor → dibangkitkan otomatis,
 *     dengan level penjualan 20 produk utama mengikuti data penjualan asli
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sequelize = require('./config/database');
const User = require('./models/user.model');
const { Brand, SubBrand, Product, ProductPrice } = require('./models/master-table.model');
const { LeadtimeDelivery, ServiceLevelPerformance, StockDistributor, Forecast } = require('./models/detail.model');
const { Location, TrackingLog } = require('./models/tracking.model');
const { stepLabel } = require('./utils/tracking.util');

// ============================================================
// 1. MASTER DATA (asli)
//    [brand, sub brand, nama produk, harga per karton (Rp), isi per karton, rata-rata penjualan asli (karton/bulan, 0 = belum ada data)]
// ============================================================
const PRODUCTS = [
  // ── Nivea › Nivea Body
  ['Nivea', 'Nivea Body', 'NBO Radiant & Smooth Lotion 100ml', 1260000, 24, 178],
  ['Nivea', 'Nivea Body', 'NBO Radiant & Smooth Lotion 200ml', 2100000, 24, 139],
  ['Nivea', 'Nivea Body', 'NBO Radiant & Smooth Lotion 400ml', 3780000, 12, 159],
  ['Nivea', 'Nivea Body', 'NBO Intensive Moisture Lotion 100ml', 1260000, 24, 0],
  ['Nivea', 'Nivea Body', 'NBO Intensive Moisture Lotion 200ml', 2100000, 24, 192],
  ['Nivea', 'Nivea Body', 'NBO Intensive Moisture Lotion 400ml', 3780000, 12, 0],
  ['Nivea', 'Nivea Body', 'NBO Extra Bright C & E Vitamin Lotion 180ml', 2520000, 12, 130],
  ['Nivea', 'Nivea Body', 'NBO Extra Bright C & E Vitamin Lotion 320ml', 4200000, 12, 0],
  ['Nivea', 'Nivea Body', 'NBO Repair & Protect Lotion 100ml', 1260000, 24, 0],
  ['Nivea', 'Nivea Body', 'NBO Repair & Protect Lotion 200ml', 2100000, 24, 132],
  ['Nivea', 'Nivea Body', 'NBO Repair & Protect Lotion 400ml', 3780000, 12, 0],
  ['Nivea', 'Nivea Body', 'NBO Instant Glow Lotion 200ml', 2520000, 12, 0],
  ['Nivea', 'Nivea Body', 'NBO Night Nourish Lotion 200ml', 2520000, 12, 0],
  ['Nivea', 'Nivea Body', 'NBO Firm & Smooth Lotion 200ml', 2520000, 12, 0],
  ['Nivea', 'Nivea Body', 'NBO Whitening Cooling Hijab Serum 180ml', 3150000, 12, 0],
  // ── Nivea › Nivea Deodorant
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Black & White Female 25ml', 504000, 48, 206],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Black & White Female 50ml', 756000, 48, 125],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Black & White Male 50ml', 756000, 48, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Extra Whitening 50ml', 756000, 48, 189],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Pearl & Beauty 50ml', 756000, 48, 188],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Dry Comfort 50ml', 756000, 48, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Deep 50ml', 756000, 48, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Roll On Cool Kick Cool Blue 50ml', 756000, 48, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Spray Black & White Female 150ml', 1512000, 24, 169],
  ['Nivea', 'Nivea Deodorant', 'NDEO Spray Black & White Male 150ml', 1512000, 24, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Spray Deep 150ml', 1512000, 24, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Spray Pearl & Beauty 150ml', 1512000, 24, 0],
  ['Nivea', 'Nivea Deodorant', 'NDEO Lotion Brightening Hijab Fresh', 1008000, 24, 0],
  // ── Nivea › Nivea Face Care
  ['Nivea', 'Nivea Face Care', 'NFC MicellAIR Oil & Acne Care 125ml', 1890000, 24, 114],
  ['Nivea', 'Nivea Face Care', 'NFC MicellAIR Oil & Acne Care 400ml', 3780000, 12, 0],
  ['Nivea', 'Nivea Face Care', 'NFC MicellAIR Pearl White 125ml', 1890000, 24, 220],
  ['Nivea', 'Nivea Face Care', 'NFC MicellAIR Pearl White 200ml', 2730000, 12, 0],
  ['Nivea', 'Nivea Face Care', 'NFC MicellAIR Pearl Bright 400ml', 3780000, 12, 0],
  ['Nivea', 'Nivea Face Care', 'NFC Hokkaido Rose Whip Facial Foam 100ml', 1890000, 24, 236],
  ['Nivea', 'Nivea Face Care', 'NFC Sparkling Bright Facial Foam 100ml', 1890000, 24, 0],
  ['Nivea', 'Nivea Face Care', 'NFC Eye Make Up Remover Double Effect 125ml', 2520000, 24, 0],
  // ── Nivea › Nivea Men
  ['Nivea', 'Nivea Men', 'NM Creme Tin 30ml', 630000, 48, 0],
  ['Nivea', 'Nivea Men', 'NM Creme Tin 75ml', 1260000, 24, 0],
  ['Nivea', 'Nivea Men', 'NM White Oil Clear Anti Shine Facial Foam 100ml', 1890000, 24, 0],
  ['Nivea', 'Nivea Men', 'NM White Oil Clear Anti Shine Facial Foam 50ml', 1050000, 48, 0],
  ['Nivea', 'Nivea Men', 'NM Extra Bright C&HYA Vitamin Scrub 100ml', 1890000, 24, 0],
  ['Nivea', 'Nivea Men', 'NM Acne Oil Clear Acne Defense Facial Foam 100ml', 1890000, 24, 0],
  // ── Nivea › Nivea Sun
  ['Nivea', 'Nivea Sun', 'NSUN Protect & Moisture SPF50 Lotion 75ml', 1680000, 24, 131],
  ['Nivea', 'Nivea Sun', 'NSUN Protect & Moisture SPF50+ Lotion 200ml', 3360000, 12, 0],
  ['Nivea', 'Nivea Sun', 'NSUN Extra Protect C & E Vitamin SPF50 30ml', 1260000, 24, 0],
  ['Nivea', 'Nivea Sun', 'NSUN Kids Ultra Sensitive SPF50+ Spray 200ml', 4200000, 12, 0],
  ['Nivea', 'Nivea Sun', 'NSUN Protect & Refresh SPF50 Aerosol 200ml', 3360000, 12, 0],
  // ── Nivea › Nivea Lip Care
  ['Nivea', 'Nivea Lip Care', 'NLC Lip Balm Original Essential', 630000, 48, 0],
  ['Nivea', 'Nivea Lip Care', 'NLC Lip Balm Strawberry Shine', 630000, 48, 0],
  // ── Nivea › Nivea Creme
  ['Nivea', 'Nivea Creme', 'NCRM Creme Tin 60ml', 1260000, 24, 0],
  ['Nivea', 'Nivea Creme', 'NSFT Soft 100ml', 1680000, 24, 0],
  ['Nivea', 'Nivea Creme', 'NSFT Soft 50ml', 840000, 48, 0],
  // ── Hansaplast › HP Plester
  ['Hansaplast', 'HP Plester', 'HP Kain Elastis Mix 10s', 1342600, 200, 197],
  ['Hansaplast', 'HP Plester', 'HP Kain Elastis Mix 20s', 2350000, 100, 0],
  ['Hansaplast', 'HP Plester', 'HP Kain Elastis Finger Strips 6s', 1007700, 150, 0],
  ['Hansaplast', 'HP Plester', 'HP Junior Fun 10s', 1342600, 200, 118],
  ['Hansaplast', 'HP Plester', 'HP Junior Fun 100s', 6713000, 50, 0],
  ['Hansaplast', 'HP Plester', 'HP Transparent 10s', 1342600, 200, 0],
  ['Hansaplast', 'HP Plester', 'HP Disney Marvel Avengers 10s', 1342600, 200, 0],
  ['Hansaplast', 'HP Plester', 'HP Frozen 10s', 1342600, 200, 0],
  ['Hansaplast', 'HP Plester', 'HP Mickey 10s', 1342600, 200, 0],
  ['Hansaplast', 'HP Plester', 'HP Aqua Protect 6s', 1342600, 200, 0],
  ['Hansaplast', 'HP Plester', 'HP Plester Bekas Luka 21s', 5090000, 50, 0],
  ['Hansaplast', 'HP Plester', 'HP Kain Elastis Toples 24x10s', 8055600, 24, 0],
  // ── Hansaplast › HP Koyo
  ['Hansaplast', 'HP Koyo', 'HP Koyo Hangat Resealable 10s', 1342600, 200, 237],
  ['Hansaplast', 'HP Koyo', 'HP Koyo Panas Resealable 10s', 1342600, 200, 171],
  ['Hansaplast', 'HP Koyo', 'HP Koyo Hangat Hanger', 1272700, 50, 0],
  ['Hansaplast', 'HP Koyo', 'HP Koyo Panas Hanger', 1272700, 50, 0],
  ['Hansaplast', 'HP Koyo', 'HP Koyo Hangat Hanger + Kaos', 1590900, 50, 0],
  // ── Hansaplast › HP Antiseptik
  ['Hansaplast', 'HP Antiseptik', 'HP Antiseptik Pembersih Luka 20ml', 1236000, 200, 198],
  ['Hansaplast', 'HP Antiseptik', 'HP Antiseptik Pembersih Luka Spray 40ml', 2060000, 100, 0],
  ['Hansaplast', 'HP Antiseptik', 'HP Salep Luka 20g', 2060000, 100, 0],
  // ── Hansaplast › HP Roll & Rol
  ['Hansaplast', 'HP Roll & Rol', 'HP Roll Kain 1.25cm x 1m', 3440000, 1000, 0],
  ['Hansaplast', 'HP Roll & Rol', 'HP Roll Kain 1.25cm x 5m', 8600000, 500, 0],
  ['Hansaplast', 'HP Roll & Rol', 'HP Roll Kain 2.5cm x 4.5m Hospital', 9030000, 300, 0],
  ['Hansaplast', 'HP Roll & Rol', 'HP Rol Plester Putih 1m x 10cm', 5150000, 200, 0],
  ['Hansaplast', 'HP Roll & Rol', 'HP 2638 Kain Elastis Jumbo 50s', 5090000, 50, 0],
];

// ============================================================
// 2. USER
// ============================================================
const USERS = [
  ['admin', 'admin123', 'admin'],
  ['manager', 'manager123', 'admin'],
  ['staff', 'staff123', 'staff'],
  ['driver', 'driver123', 'driver'],
  ['driver2', 'driver123', 'driver'],
  ['driver3', 'driver123', 'driver'],
];

// ============================================================
// 3. COVERAGE (asli dari Data_Channel.xlsx)
//    Nilai status per toko mengikuti urutan produk di COVERAGE_*.products  (1 = ada, 0 = belum)
// ============================================================
const COVERAGE_GT = {
  products: [ // pemerataan distribusi 5 SKU
    'NBO Repair & Protect Lotion 400ml',
    'NBO Instant Glow Lotion 200ml',
    'NBO Firm & Smooth Lotion 200ml',
    'NBO Whitening Cooling Hijab Serum 180ml',
    'NDEO Roll On Black & White Female 25ml',
  ],
  stores: {
    'Toko Budi':                    [1, 1, 1, 1, 1],
    'Kios Ceria Maumere':           [1, 1, 1, 1, 1],
    'Kios Cintya Cancar':           [1, 1, 0, 1, 0],
    'Kios Claudya Aimere':          [1, 0, 1, 0, 1],
    'Kios Cristan Karot':           [1, 1, 0, 1, 1],
    'Kios Cristin / Rowang Ruteng': [1, 1, 1, 1, 1],
    'Kios D Kanatang Waingapu':     [1, 0, 1, 0, 0],
    'Kios Damai Lembor':            [1, 1, 0, 1, 1],
    'Kios Dealova':                 [1, 1, 1, 1, 1],
    'Toko Anwar':                   [1, 1, 1, 1, 1],
  },
};

const COVERAGE_MT = {
  products: [ // pemenuhan produk
    'NBO Extra Bright C & E Vitamin Lotion 180ml',
    'NDEO Lotion Brightening Hijab Fresh',
    'NDEO Spray Black & White Female 150ml',
    'NDEO Roll On Pearl & Beauty 50ml',
    'NDEO Roll On Black & White Female 25ml',
    'NDEO Roll On Black & White Female 50ml',
    'NDEO Roll On Extra Whitening 50ml',
    'NDEO Roll On Dry Comfort 50ml',
    'NDEO Roll On Deep 50ml',
    'NDEO Roll On Cool Kick Cool Blue 50ml',
  ],
  stores: {
    'Mirota Godean':    [1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
    'Mirota Malioboro': [1, 1, 1, 0, 1, 1, 0, 1, 1, 0],
    'Luwes 1':          [1, 1, 0, 1, 0, 1, 1, 0, 1, 0],
    'Luwes 2':          [1, 1, 1, 0, 1, 0, 1, 1, 1, 1],
    'Mirota Kasihan':   [1, 1, 0, 1, 1, 1, 0, 1, 0, 1],
  },
};

// ============================================================
// 4. HELPER
// ============================================================
let seed = 20261101; // angka tetap → hasil seed selalu sama
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const between = (min, max) => Math.round(min + rand() * (max - min));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

const today = new Date();
today.setHours(12, 0, 0, 0);

// Bulan data: Januari 2 tahun lalu s/d bulan ini
// (Product Performance membandingkan kuartal yang sama tahun lalu, jadi baris tahun lalu juga butuh pembanding)
const MONTHS = [];
for (let d = new Date(today.getFullYear() - 2, 0, 1, 12); d <= today; d = addMonths(d, 1)) MONTHS.push(new Date(d));
const currentQuarter = Math.floor(today.getMonth() / 3);
// Kuartal terakhir yang SUDAH SELESAI (lintas tahun) → dipakai Product Performance untuk status
const quarterNo = (d) => d.getFullYear() * 4 + Math.floor(d.getMonth() / 3);
const lastDoneQuarter = today.getFullYear() * 4 + currentQuarter - 1;

// Pola musiman (pengali penjualan per bulan, Jan..Des): Ramadan/Lebaran & akhir tahun naik
const SEASON = [0.95, 1.05, 1.2, 1.25, 1.0, 0.9, 0.9, 0.95, 1.0, 1.0, 1.1, 1.2];
// Karakter tiap channel (supaya data tiap channel tidak kembar):
//   scale    : besar penjualan relatif
//   carry    : persentase produk yang dijual di jaringan tersebut
//   fill     : rentang pemenuhan order normal (service level)
//   onTime   : peluang pengiriman tiba tepat (Delivered)
//   leadtime : jumlah data pengiriman 12 bulan terakhir
//   trendSet : pola tren kuartal terakhir yang selesai → status Product Performance berbeda
const ACCOUNTS = {
  indomaret: { scale: 1, carry: 1, fill: [0.84, 0.98], onTime: 0.86, leadtime: 80, trendSet: [0.5, 0.55, 0.9, 1, 1, 1.05, 1.1, 1.6, 1.8, 1] },
  alfamart:  { scale: 0.75, carry: 0.55, fill: [0.8, 0.96], onTime: 0.74, leadtime: 70, trendSet: [1, 1.7, 0.6, 1, 1.4, 0.95, 0.5, 1.05, 1, 1.9] },
  // Modern Trade (supermarket / minimarket independen) & General Trade (toko kelontong / grosir):
  // penjualan lebih kecil, pengiriman lebih sering telat
  mt:        { scale: 0.4, carry: 0.35, fill: [0.78, 0.95], onTime: 0.78, leadtime: 60, trendSet: [1, 0.55, 1.5, 1, 0.9, 1.7, 1.05, 0.6, 1, 1.1] },
  gt:        { scale: 0.25, carry: 0.2, fill: [0.72, 0.92], onTime: 0.7, leadtime: 50, trendSet: [1.6, 1, 0.5, 1.05, 1, 0.6, 1.4, 1, 0.95, 1.8] },
};
// Geser pola tren per channel supaya produk yang naik / turun berbeda-beda
const TREND_OFFSET = { indomaret: 0, alfamart: 3, mt: 5, gt: 7 };
const ACCOUNT_LABEL = { indomaret: 'Indomaret', alfamart: 'Alfamart', mt: 'Modern Trade', gt: 'General Trade' };

function backupDatabase() {
  const dbFile = path.resolve('database.sqlite');
  if (!fs.existsSync(dbFile)) return null;
  const dir = path.resolve('backup');
  fs.mkdirSync(dir, { recursive: true });
  const n = new Date();
  const stamp = `${n.getFullYear()}${pad(n.getMonth() + 1)}${pad(n.getDate())}-${pad(n.getHours())}${pad(n.getMinutes())}${pad(n.getSeconds())}`;
  const target = path.join(dir, `database-${stamp}.sqlite`);
  fs.copyFileSync(dbFile, target);
  return target;
}

// ============================================================
// 5. PROSES SEED
// ============================================================
async function main() {
  if (!process.argv.includes('--yes')) {
    console.log('\nScript ini MENGHAPUS SEMUA DATA lalu mengisinya dengan data demo.');
    console.log('Database lama akan dibackup ke folder backup/ terlebih dulu.');
    console.log('\nJalankan dengan:  node src/seed.js --yes\n');
    process.exit(0);
  }

  sequelize.options.logging = false;
  let ActivityLog = null;
  try { ActivityLog = require('./models/activityLog.model'); } catch { /* Activity Log belum dipasang */ }

  const backup = backupDatabase();
  console.log(backup ? `[1/6] Backup database → ${backup}` : '[1/6] Belum ada database, backup dilewati');

  // Hapus SEMUA tabel lama dulu (termasuk tabel fitur yang sudah dibuang, mis. coverage & stock indomaret),
  // supaya relasi ke tabel lama tidak bikin error saat tabel dibuat ulang
  await sequelize.query('PRAGMA foreign_keys = OFF');
  const [oldTables] = await sequelize.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
  for (const { name } of oldTables) await sequelize.query(`DROP TABLE IF EXISTS \`${name}\``);
  await sequelize.query('PRAGMA foreign_keys = ON');
  await sequelize.sync({ force: true });
  console.log('[2/6] Tabel dibuat ulang');

  // ---------- User ----------
  await User.bulkCreate(await Promise.all(USERS.map(async ([username, pw, role]) => ({
    username, password: await bcrypt.hash(pw, 10), role,
  }))));

  // ---------- Master ----------
  const brandIds = {};
  const subIds = {};
  const products = [];
  const priceRows = [];
  const THIS_YEAR = today.getFullYear();
  // Harga tahun sebelumnya dihitung mundur dari harga sekarang:
  // umumnya naik 4–10%/tahun, sebagian naik tajam 15–25%, sebagian turun 3–8% (penyesuaian / promo)
  const yearlyChange = () => {
    const r = rand();
    if (r < 0.15) return -(0.03 + rand() * 0.05);
    if (r < 0.3) return 0.15 + rand() * 0.1;
    return 0.04 + rand() * 0.06;
  };
  const round500 = (v) => Math.max(500, Math.round(v / 500) * 500);
  for (const [brandName, subName, name, harga, qty, base] of PRODUCTS) {
    if (!brandIds[brandName]) brandIds[brandName] = (await Brand.create({ name: brandName })).id;
    const subKey = `${brandName}|${subName}`;
    if (!subIds[subKey]) subIds[subKey] = (await SubBrand.create({ name: subName, brandId: brandIds[brandName] })).id;
    const p = await Product.create({ name, subBrandId: subIds[subKey], hargaPerCarton: harga, qtyPerCarton: qty });
    const prices = { [THIS_YEAR]: harga };
    for (let y = THIS_YEAR - 1; y >= THIS_YEAR - 2; y--) prices[y] = round500(prices[y + 1] / (1 + yearlyChange()));
    for (const [year, h] of Object.entries(prices)) priceRows.push({ productId: p.id, year: Number(year), hargaPerCarton: h });
    products.push({
      id: p.id, brandId: brandIds[brandName], subBrandId: subIds[subKey], name, harga, prices, idx: products.length,
      base: base || between(25, 90), // produk tanpa data asli → volume kecil
      utama: base > 0,
    });
  }
  await ProductPrice.bulkCreate(priceRows);
  console.log(`[3/6] Master: ${Object.keys(brandIds).length} brand, ${Object.keys(subIds).length} sub brand, ${products.length} produk, ${USERS.length} user, ${priceRows.length} harga tahunan (${THIS_YEAR - 2}–${THIS_YEAR})`);

  // ---------- Produk yang dijual tiap akun + minat pembeli per produk ----------
  // Produk utama & produk wajib selalu dijual; sisanya dipilih sesuai `carry`
  //   Key Account : produk coverage GT + MT · Modern Trade : 50 produk MT · General Trade : 5 SKU GT
  const WAJIB = {
    indomaret: new Set([...COVERAGE_GT.products, ...COVERAGE_MT.products]),
    alfamart:  new Set([...COVERAGE_GT.products, ...COVERAGE_MT.products]),
    mt:        new Set(COVERAGE_MT.products),
    gt:        new Set(COVERAGE_GT.products),
  };
  const carried = {};
  for (const [account, cfg] of Object.entries(ACCOUNTS)) {
    carried[account] = products
      .filter((p) => p.utama || WAJIB[account].has(p.name) || rand() < cfg.carry)
      .map((p) => ({
        ...p,
        affinity: account === 'indomaret' ? 1 : 0.6 + rand() * 0.8, // tiap channel punya produk yang lebih / kurang laku
        trend: cfg.trendSet[(p.idx + TREND_OFFSET[account]) % cfg.trendSet.length],
      }));
  }

  // Penjualan dasar (karton/bulan) per akun per produk sebelum pengaruh pengiriman
  const baseSales = (account, p, m, idx) => {
    const cfg = ACCOUNTS[account];
    const growth = 0.9 + idx * 0.008;
    const isTrendQuarter = quarterNo(m) === lastDoneQuarter;
    return Math.max(1, Math.round(p.base * cfg.scale * p.affinity * SEASON[m.getMonth()] * growth
      * (isTrendQuarter ? p.trend : 1) * (0.92 + rand() * 0.16)));
  };
  const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

  // ---------- Leadtime (12 bulan terakhir, per akun) ----------
  // Qty order mengikuti penjualan produk di akun tsb. Status Delayed/Cancelled nanti
  // menurunkan service level produk itu di bulan yang sama (lose sales naik).
  const lt = [];
  const disrupted = new Set(); // `${account}|${productId}|${YYYY-MM}` → pengiriman bermasalah
  const DELAY_NOTES = ['Menunggu armada pengiriman', 'Antrean bongkar di gudang distributor', 'Cuaca buruk di jalur pengiriman', 'Stok pabrik belum tersedia', 'Priority shipment tertunda'];
  const CANCEL_NOTES = ['Order dibatalkan oleh principal', 'Duplikasi PO', 'Perubahan alokasi stok'];
  for (const [account, cfg] of Object.entries(ACCOUNTS)) {
    const list = carried[account];
    const utama = list.filter((p) => p.utama);
    for (let i = 0; i < cfg.leadtime; i++) {
      const p = rand() < 0.65 ? pick(utama) : pick(list);
      const keluar = addDays(today, between(-365, 3));
      const eta = addDays(keluar, between(7, 18)); // leadtime 1–3 minggu
      let status;
      if (eta > today) { const r = rand(); status = r < 0.7 ? 'On Process' : r < 0.92 ? 'Delayed' : 'Cancelled'; } // belum tiba
      else status = rand() < cfg.onTime ? 'Delivered' : rand() < 0.65 ? 'Delayed' : 'Cancelled';
      const monthly = p.base * cfg.scale * p.affinity;
      const qtyOrder = Math.max(5, Math.round(monthly * (0.35 + rand() * 0.35))); // ±1/3–2/3 kebutuhan sebulan
      lt.push({
        brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account,
        qtyOrder, tanggalKeluarPabrik: iso(keluar), eta: iso(eta), status,
        notes: status === 'Delayed' ? pick(DELAY_NOTES) : status === 'Cancelled' ? pick(CANCEL_NOTES) : null,
      });
      if (status !== 'Delivered') disrupted.add(`${account}|${p.id}|${monthKey(eta)}`);
    }
  }
  lt.sort((a, b) => a.eta.localeCompare(b.eta));
  await LeadtimeDelivery.bulkCreate(lt);
  const ltCount = (acc) => lt.filter((x) => x.account === acc).reduce((c, x) => ({ ...c, [x.status]: (c[x.status] || 0) + 1 }), {});
  console.log(`[4/6] Leadtime: ${lt.length} — ` + Object.keys(ACCOUNTS).map((a) =>
    `${a} ${lt.filter((x) => x.account === a).length} (${Object.entries(ltCount(a)).map(([k, v]) => `${k} ${v}`).join(', ')})`).join('; '));

  // ---------- Service Level & Forecast (bulanan, per akun) ----------
  const sl = [];
  const fc = [];
  for (const [account, cfg] of Object.entries(ACCOUNTS)) {
    for (const p of carried[account]) {
      const ids = { brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account };
      MONTHS.forEach((m, idx) => {
        const total = baseSales(account, p, m, idx);
        let fill = cfg.fill[0] + rand() * (cfg.fill[1] - cfg.fill[0]);
        // Pengiriman Delayed / Cancelled di bulan ini → order tidak terpenuhi, lose sales naik
        if (disrupted.has(`${account}|${p.id}|${monthKey(m)}`)) fill -= 0.12 + rand() * 0.1;
        const actual = Math.round(total * Math.max(0.5, fill));
        sl.push({
          ...ids, periodDate: iso(m), totalSales: total, actualSales: actual, loseSales: total - actual,
          performance: Number(((actual / total) * 100).toFixed(2)),
        });
        // Forecast dalam KARTON per minggu (sedikit di atas permintaan); nilai Rp dihitung aplikasi pakai harga tahun itu
        const weekly = (total * 1.03) / 4;
        fc.push({
          ...ids, periodDate: iso(m),
          week1: Math.max(0, Math.round(weekly * (0.9 + rand() * 0.2))), week2: Math.max(0, Math.round(weekly * (0.9 + rand() * 0.2))),
          week3: Math.max(0, Math.round(weekly * (0.9 + rand() * 0.2))), week4: Math.max(0, Math.round(weekly * (0.9 + rand() * 0.2))),
        });
      });
    }
  }
  await ServiceLevelPerformance.bulkCreate(sl);
  await Forecast.bulkCreate(fc);
  console.log(`[5/6] Service Level & Forecast: ${sl.length} baris masing-masing (${MONTHS.length} bulan; ` + Object.keys(ACCOUNTS).map((a) => `${ACCOUNT_LABEL[a]} ${carried[a].length} produk`).join(', ') + ')');

  // ---------- Stock Distributor (stok gudang distributor → SAMA untuk Indomaret & Alfamart) ----------
  // Stok dicatat PER BATCH (produk + expire date), sama seperti aturan di aplikasi:
  //   - tiap kiriman Delivered 9 bulan terakhir = 1 batch, expire date = tanggal masuk (ETA) + 24 bulan
  //   - sisa stok lama = batch tersendiri dengan expire date lebih dekat
  //   - pakai prinsip FEFO: batch yang expire duluan sudah lebih banyak terjual,
  //     jadi sisa stok paling banyak ada di batch terbaru
  // Produk slow moving (6 bulan terakhir tidak dapat kiriman) → stok lama dengan expire date dekat.
  const sd = [];
  const nineMonthsAgo = addMonths(today, -9);
  const sixMonthsAgo = addMonths(today, -6);
  const stockInfo = products.map((p) => {
    const sold = sl.filter((r) => r.productId === p.id);
    const last3 = MONTHS.slice(-3).map((m) => sold.filter((r) => r.periodDate === iso(m)).reduce((s, r) => s + r.actualSales, 0));
    const avgL3m = Math.round(last3.reduce((s, v) => s + v, 0) / 3);
    const delivered = lt.filter((x) => x.productId === p.id && x.status === 'Delivered');
    const lastIn = delivered.length ? new Date(delivered[delivered.length - 1].eta) : null;
    return { p, avgL3m, delivered, lastIn };
  });
  // 8 produk paling lambat laku yang 6 bulan terakhir tidak dapat kiriman → stok lama, expire date dekat
  const slowMoving = new Set(stockInfo
    .filter((x) => !x.lastIn || x.lastIn < sixMonthsAgo)
    .sort((a, b) => a.avgL3m - b.avgL3m)
    .slice(0, 8)
    .map((x) => x.p.id));

  const priceOn = (p, date) => p.prices[date.getFullYear()] || p.harga;
  for (const { p, avgL3m, delivered } of stockInfo) {
    // Kiriman 9 bulan terakhir, digabung per tanggal masuk, terbaru dulu (maksimal 2 batch)
    const byEta = {};
    delivered.filter((x) => new Date(x.eta) >= nineMonthsAgo)
      .forEach((x) => { byEta[x.eta] = (byEta[x.eta] || 0) + x.qtyOrder; });
    const arrivals = Object.entries(byEta).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 2);

    const batches = [];
    arrivals.forEach(([eta, qty], i) => {
      // FEFO: batch terbaru masih banyak sisanya, batch lebih lama sudah lebih banyak terjual
      const take = Math.round(qty * (i === 0 ? 0.5 + rand() * 0.4 : 0.15 + rand() * 0.3));
      if (take <= 0) return;
      const received = new Date(`${eta}T12:00:00`);
      batches.push({ received, expired: addMonths(received, 24), qty: take });
    });
    // Sisa stok lama: selalu ada kalau tidak ada kiriman baru, kadang ada kalau ada kiriman baru (jumlahnya kecil)
    if (batches.length === 0 || rand() < 0.45) {
      const expired = slowMoving.has(p.id) ? addDays(today, between(-15, 85)) : addMonths(today, between(6, 18));
      const received = addMonths(expired, -24);
      const qty = batches.length === 0
        ? Math.max(5, Math.round(avgL3m * (0.6 + rand() * 0.9)))
        : Math.max(1, Math.min(Math.round(avgL3m * (0.1 + rand() * 0.3)), ...batches.map((b) => b.qty))); // stok lama paling sedikit
      batches.push({ received: received < today ? received : today, expired, qty });
    }

    for (const b of batches) {
      const row = {
        brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id,
        stockQuantity: b.qty, avgL3m, totalValue: b.qty * priceOn(p, b.received),
        periodDate: iso(b.received), expiredDate: iso(b.expired), lastUpdated: new Date(),
      };
      for (const account of Object.keys(ACCOUNTS)) sd.push({ ...row, account }); // salinan identik per akun
    }
  }
  const nearExpiry = slowMoving.size;
  await StockDistributor.bulkCreate(sd);
  const batchCount = sd.length / Object.keys(ACCOUNTS).length;
  console.log(`[6/6] Stock Distributor: ${batchCount} batch untuk ${products.length} produk (sama untuk semua channel), ${nearExpiry} produk slow moving dengan expire date dekat`);

  // ---------- Order Tracking: lokasi + pengiriman inbound yang sedang jalan ----------
  // Alamat fiktif (contoh) di sekitar Klaten / Yogyakarta / Surakarta
  const LOCATIONS = [
    { name: 'Pabrik Principal (Beiersdorf)', type: 'factory', address: 'Jl. Raya Industri Kav. 12, Kawasan Industri', city: 'Malang', pic: 'Bagian Ekspedisi', phone: '0341-555-0101' },
    { name: 'Gudang PT Tiga Mutiara Prima', type: 'warehouse', address: 'Jl. Solo–Yogya Km 3 No. 45, Ngawonggo, Ceper', city: 'Klaten', pic: 'Kepala Gudang', phone: '0272-555-0145' },
    { name: 'DC Indomaret Klaten', type: 'customer', account: 'indomaret', address: 'Jl. Pemuda Selatan No. 88', city: 'Klaten', pic: 'Receiving DC', phone: '0272-555-0188' },
    { name: 'DC Alfamart Yogyakarta', type: 'customer', account: 'alfamart', address: 'Jl. Ring Road Utara No. 21, Depok', city: 'Sleman', pic: 'Receiving DC', phone: '0274-555-0121' },
    { name: 'Swalayan Mitra Sejahtera', type: 'customer', account: 'mt', address: 'Jl. Kaliurang Km 5 No. 9', city: 'Sleman', pic: 'Bu Rina', phone: '0812-5550-0909' },
    { name: 'Toko Berkah Jaya', type: 'customer', account: 'gt', address: 'Jl. Veteran No. 17, Pasar Gede', city: 'Surakarta', pic: 'Pak Slamet', phone: '0813-5550-1717' },
  ];
  const locs = await Location.bulkCreate(LOCATIONS);
  const factory = locs.find((l) => l.type === 'factory');
  const warehouse = locs.find((l) => l.type === 'warehouse');
  const drivers = (await User.findAll({ where: { role: 'driver' }, order: [['id', 'ASC']] }));
  const adminUser = await User.findOne({ where: { username: 'admin' } });

  // [tahap terakhir, status, driver ke-, hari ETA dari hari ini, catatan kendala]
  const TRACKED = [
    [1, 'On Process', 0, 3], [2, 'On Process', 0, 2], [3, 'On Process', 1, 1], [3, 'Delayed', 2, -1, 'Ban truk bocor di jalan tol, sedang diganti'],
    [4, 'On Process', 1, 0], [5, 'On Process', 2, 0], [1, 'On Process', 2, 5],
    [6, 'Delivered', 0, -2], [6, 'Delivered', 1, -4], [6, 'Delivered', 2, -6], [6, 'Delivered', 0, -9],
  ];
  const STEP_HOURS = [0, 20, 22, 30, 31, 32]; // jam setelah order dibuat untuk tiap tahap
  const trackedRows = [];
  const trackLogs = [];
  let trackNo = 1;
  for (const [step, status, dIdx, etaDays, issue] of TRACKED) {
    const acc = Object.keys(ACCOUNTS)[trackNo % 4];
    const p = carried[acc].filter((x) => x.utama)[trackNo % 5] || carried[acc][0];
    const eta = addDays(today, etaDays);
    // Pengiriman aktif: order dibuat beberapa jam lalu (cukup untuk tahap yang sudah dilewati)
    const created = status === 'Delivered'
      ? (() => { const c = addDays(eta, -2); c.setHours(8, 0, 0, 0); return c; })()
      : new Date(Date.now() - (STEP_HOURS[step - 1] + 3) * 3600 * 1000);
    const qtyOrder = 20 + (trackNo * 7) % 40;
    const qtyLoaded = step >= 2 ? qtyOrder - (trackNo % 3 === 0 ? 2 : 0) : null;
    const qtyReceived = step >= 5 ? qtyLoaded - (trackNo % 4 === 0 ? 1 : 0) : null;
    const driver = drivers[dIdx % drivers.length];
    const row = await LeadtimeDelivery.create({
      brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: acc,
      qtyOrder, tanggalKeluarPabrik: iso(created), eta: iso(eta), status, notes: issue || null,
      direction: 'inbound', originId: factory.id, destinationId: warehouse.id, driverId: driver.id,
      trackingStep: step, shipmentNo: step >= 2 ? `SJ-${iso(created).replace(/-/g, '')}-${pad(trackNo)}` : null,
      qtyLoaded, qtyReceived, qtyDamaged: qtyReceived !== null ? qtyLoaded - qtyReceived : null,
      stockApplied: status === 'Delivered', // stok demo sudah dihitung di Stock Distributor
      receivedBy: status === 'Delivered' ? 'Pak Joko (Kepala Gudang)' : null,
    });
    trackedRows.push(row);
    for (let st = 1; st <= step; st++) {
      const at = new Date(created.getTime() + STEP_HOURS[st - 1] * 3600 * 1000);
      if (at > new Date()) break;
      const by = st === 1 ? adminUser : driver;
      trackLogs.push({
        leadtimeId: row.id, event: 'step', step: st, label: stepLabel(st), userId: by.id, username: by.username, createdAt: at,
        qty: st === 1 ? qtyOrder : st === 2 ? qtyLoaded : st === 5 ? qtyReceived : null,
        note: st === 5 && qtyLoaded !== qtyReceived ? `${qtyLoaded - qtyReceived} karton penyok saat bongkar`
          : st === 6 ? `Diterima oleh: ${row.receivedBy}` : null,
      });
      if (issue && st === step) {
        trackLogs.push({ leadtimeId: row.id, event: 'issue', step, label: 'Issue Reported', note: issue, userId: driver.id, username: driver.username, createdAt: new Date(at.getTime() + 2 * 3600 * 1000) });
      }
    }
    trackNo++;
  }

  // Outbound: gudang → customer. Yang sudah dimuat (tahap ≥ 2) benar-benar mengurangi stok FEFO.
  const { deductStockFEFO } = require('./modules/detail/detail.repository');
  const customers = locs.filter((l) => l.type === 'customer');
  // [tahap terakhir, status, driver ke-, hari ETA, customer ke-, catatan kendala]
  const OUTBOUND = [
    [1, 'On Process', 1, 1, 0], [2, 'On Process', 0, 0, 1], [3, 'On Process', 2, 0, 2],
    [4, 'Delayed', 0, 0, 3, 'Antre bongkar, gudang customer penuh'], [6, 'Delivered', 1, -1, 0], [6, 'Delivered', 2, -3, 2],
  ];
  let outNo = 1;
  for (const [step, status, dIdx, etaDays, cIdx, issue] of OUTBOUND) {
    const cust = customers[cIdx % customers.length];
    const acc = cust.account;
    // produk yang stoknya cukup di gudang
    const stockRows = await StockDistributor.findAll({ where: { account: 'indomaret' } });
    const perProduct = {};
    stockRows.forEach((r) => { perProduct[r.productId] = (perProduct[r.productId] || 0) + r.stockQuantity; });
    const options = carried[acc].filter((p) => (perProduct[p.id] || 0) >= 20);
    const p = options[(outNo * 3) % options.length];
    const eta = addDays(today, etaDays);
    const created = status === 'Delivered'
      ? (() => { const c = addDays(eta, -1); c.setHours(8, 0, 0, 0); return c; })()
      : new Date(Date.now() - (STEP_HOURS[step - 1] + 3) * 3600 * 1000);
    const qtyOrder = Math.min(perProduct[p.id], 6 + (outNo * 5) % 15);
    const qtyLoaded = step >= 2 ? qtyOrder : null;
    const qtyReceived = step >= 5 ? qtyLoaded - (outNo % 3 === 0 ? 1 : 0) : null;
    const driver = drivers[dIdx % drivers.length];
    const used = step >= 2 ? await deductStockFEFO(p.id, qtyLoaded) : null;
    const row = await LeadtimeDelivery.create({
      brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: acc,
      qtyOrder, tanggalKeluarPabrik: iso(created), eta: iso(eta), status, notes: issue || null,
      direction: 'outbound', originId: warehouse.id, destinationId: cust.id, driverId: driver.id,
      trackingStep: step, shipmentNo: step >= 2 ? `DO-${iso(created).replace(/-/g, '')}-${pad(outNo)}` : null,
      qtyLoaded, qtyReceived, qtyDamaged: qtyReceived !== null ? qtyLoaded - qtyReceived : null,
      stockApplied: !!used, stockBatches: used ? JSON.stringify(used) : null,
      receivedBy: status === 'Delivered' ? cust.pic : null,
    });
    trackedRows.push(row);
    for (let st = 1; st <= step; st++) {
      const at = new Date(created.getTime() + STEP_HOURS[st - 1] * 3600 * 1000);
      if (at > new Date()) break;
      const by = st === 1 ? adminUser : driver;
      trackLogs.push({
        leadtimeId: row.id, event: 'step', step: st, label: stepLabel(st), userId: by.id, username: by.username, createdAt: at,
        qty: st === 1 ? qtyOrder : st === 2 ? qtyLoaded : st === 5 ? qtyReceived : null,
        note: st === 2 && used ? 'FEFO: ' + used.map((u) => `${u.qty} ctn exp ${u.expiredDate}`).join(', ')
          : st === 5 && qtyLoaded !== qtyReceived ? `${qtyLoaded - qtyReceived} karton kurang saat dihitung customer`
          : st === 6 ? `Diterima oleh: ${row.receivedBy}` : null,
      });
      if (issue && st === step) {
        trackLogs.push({ leadtimeId: row.id, event: 'issue', step, label: 'Issue Reported', note: issue, userId: driver.id, username: driver.username, createdAt: new Date(at.getTime() + 3600 * 1000) });
      }
    }
    outNo++;
  }

  await TrackingLog.bulkCreate(trackLogs.filter((l) => l.createdAt <= new Date()));
  const nOut = trackedRows.filter((r) => r.direction === 'outbound').length;
  console.log(`      Order Tracking: ${locs.length} lokasi, ${trackedRows.length - nOut} inbound + ${nOut} outbound ber-driver (${drivers.map((d) => d.username).join(', ')})`);

  // ---------- Activity Log (contoh riwayat 14 hari terakhir, kalau fitur sudah dipasang) ----------
  if (ActivityLog) {
    const userRows = await User.findAll();
    const uid = Object.fromEntries(userRows.map((u) => [u.username, u.id]));
    const admins = USERS.filter(([, , r]) => r === 'admin').map(([u]) => u);
    const ACC = ACCOUNT_LABEL;
    const logs = [];
    const at = (daysAgo, hour, minute) => { const d = addDays(today, -daysAgo); d.setHours(hour, minute, between(0, 59), 0); return d; };
    for (let day = 13; day >= 0; day--) {
      const login = USERS.filter(() => rand() < 0.8);
      for (const [username] of login) {
        logs.push({ userId: uid[username], username, action: 'Login', module: 'Login', description: null, createdAt: at(day, between(7, 9), between(0, 59)) });
      }
      if (rand() < 0.35) {
        // Login gagal: kadang password salah (user terdaftar), kadang salah ketik username (disamarkan)
        if (rand() < 0.6) {
          const [u] = pick(USERS);
          const n = between(1, 3);
          logs.push({ userId: uid[u], username: u, action: 'Login Gagal', module: 'Login', description: n > 1 ? `Password salah · ${n}x percobaan` : 'Password salah', createdAt: at(day, 8, between(0, 59)) });
        } else {
          const typo = pick(['ad***n1', 'ma***er', 'us***12', 'st***ff', 'ad***in']);
          const n = between(1, 4);
          logs.push({ userId: null, username: typo, action: 'Login Gagal', module: 'Login', description: n > 1 ? `Username tidak terdaftar · ${n}x percobaan` : 'Username tidak terdaftar', createdAt: at(day, 8, between(0, 59)) });
        }
      }
      const changes = between(2, 5);
      for (let i = 0; i < changes; i++) {
        const who = pick(admins);
        const acc = pick(Object.keys(ACC));
        const p = pick(carried[acc]);
        const r = rand();
        const [action, module, description] =
          r < 0.3 ? ['Tambah', 'Leadtime Delivery', `${p.name} (${ACC[acc]})`]
          : r < 0.5 ? ['Edit', 'Leadtime Delivery', `${p.name} (${ACC[acc]})`]
          : r < 0.68 ? ['Tambah', 'Service Level', `${p.name} (${ACC[acc]})`]
          : r < 0.8 ? ['Edit', 'Stock Distributor', `${p.name} (${ACC[acc]})`]
          : r < 0.9 ? ['Edit', 'Forecast', `${p.name} (${ACC[acc]})`]
          : ['Tambah', 'Forecast', `${p.name} (${ACC[acc]})`];
        logs.push({ userId: uid[who], username: who, action, module, description, createdAt: at(day, between(9, 16), between(0, 59)) });
      }
    }
    const now = new Date();
    const pastLogs = logs.filter((l) => l.createdAt <= now).sort((a, b) => a.createdAt - b.createdAt); // tidak boleh melebihi waktu sekarang
    logs.length = 0;
    logs.push(...pastLogs);
    await ActivityLog.bulkCreate(logs.map((l) => ({ ...l, ipAddress: '127.0.0.1' })));
    console.log(`      Activity Log: ${logs.length} contoh riwayat 14 hari terakhir`);
  }

  console.log('\nSelesai. Akun:');
  USERS.forEach(([u, pw, role]) => console.log(`  ${u.padEnd(8)} / ${pw.padEnd(10)} (${role})`));
  console.log('');
  await sequelize.close();
}

main().catch(async (err) => {
  console.error('\n[ERROR] Seed gagal:', err.message);
  await sequelize.close();
  process.exit(1);
});