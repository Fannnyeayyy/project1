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
 *   - Service Level, Leadtime, Stock Distributor, Kartu Stok, Order Tracking → hasil SIMULASI gudang
 *     hari per hari selama 3 tahun, jadi semuanya saling nyambung (lihat bagian "SIMULASI GUDANG").
 *     Level penjualan 20 produk utama mengikuti data penjualan asli.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sequelize = require('./config/database');
const User = require('./models/user.model');
const { Brand, SubBrand, Product, ProductPrice } = require('./models/master-table.model');
const { LeadtimeDelivery, ServiceLevelPerformance, StockDistributor, Forecast } = require('./models/detail.model');
const { Location, TrackingLog } = require('./models/tracking.model');
const StockMovement = require('./models/stockMovement.model');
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

  // ============================================================
  // SIMULASI GUDANG 3 TAHUN (Januari 2 tahun lalu s/d hari ini), hari per hari.
  // Semua data di bawah saling nyambung:
  //   penjualan harian ke 4 channel  → stok berkurang FEFO      → Service Level (actual = yang terkirim)
  //   stok tipis                     → pesan ke pabrik          → Leadtime Inbound (Delivered / Delayed / Cancelled)
  //   barang datang                  → batch baru (exp +24 bln) → Stock Distributor
  //   stok habis / pengiriman telat  → order tidak terpenuhi    → Lose Sales naik
  //   batch kedaluwarsa              → dihapus dari stok        → Kartu Stok "Expired"
  //   semua perubahan stok           → Kartu Stok (penjualan dicatat per minggu per channel)
  //   2 minggu terakhir              → pengiriman ber-driver di Order Tracking (inbound & outbound)
  // ============================================================
  const NOW = new Date();
  const H = 3600 * 1000;
  const accs = Object.keys(ACCOUNTS);
  const daysIn = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const atHour = (d, h, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
  const clampNow = (t, back = 0) => (t > NOW ? new Date(NOW.getTime() - 60000 - back * 1000) : t);
  const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  const isCurrentMonth = (m) => sameMonth(m, today);
  const DELAY_NOTES = ['Menunggu armada pengiriman', 'Antrean bongkar di gudang distributor', 'Cuaca buruk di jalur pengiriman', 'Stok pabrik belum tersedia', 'Priority shipment tertunda'];
  const CANCEL_NOTES = ['Order dibatalkan oleh principal', 'Duplikasi PO', 'Perubahan alokasi stok'];

  // ---------- 1. Rencana penjualan per bulan (permintaan customer) + Forecast ----------
  // total  = permintaan customer (karton) · target = yang siap dikirim (permintaan × tingkat pemenuhan normal channel)
  // Bulan berjalan: hanya sampai hari ini (month-to-date)
  const plan = {}; // `${acc}|${pid}|${YYYY-MM}`
  const fc = [];
  for (const acc of accs) {
    const cfg = ACCOUNTS[acc];
    for (const p of carried[acc]) {
      const ids = { brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: acc };
      MONTHS.forEach((m, idx) => {
        const fullTotal = baseSales(acc, p, m, idx);
        const fill = cfg.fill[0] + rand() * (cfg.fill[1] - cfg.fill[0]);
        const part = isCurrentMonth(m) ? today.getDate() / daysIn(m) : 1;
        const total = Math.max(isCurrentMonth(m) ? 0 : 1, Math.round(fullTotal * part));
        plan[`${acc}|${p.id}|${monthKey(m)}`] = { ...ids, m, total, target: Math.round(total * fill), shipped: 0 };
        // Forecast (rencana, karton per minggu) — sedikit di atas permintaan sebulan penuh
        const weekly = (fullTotal * 1.03) / 4;
        const w = () => Math.max(0, Math.round(weekly * (0.9 + rand() * 0.2)));
        fc.push({ ...ids, periodDate: iso(m), week1: w(), week2: w(), week3: w(), week4: w() });
      });
    }
  }
  // Jatah kirim hari ke-d dalam bulan (dibagi rata, totalnya pas = target)
  const dayShare = (target, d, days) => Math.floor((d * target) / days) - Math.floor(((d - 1) * target) / days);
  const monthDays = (m) => (isCurrentMonth(m) ? today.getDate() : daysIn(m));
  const dailyNeed = (pid, day) => accs.reduce((sum, acc) => {
    const pl = plan[`${acc}|${pid}|${monthKey(day)}`];
    return sum + (pl ? pl.target / monthDays(day) : 0);
  }, 0);

  // ---------- 2. Lokasi & driver (dipakai pengiriman ber-driver 2 minggu terakhir) ----------
  // Alamat fiktif (contoh) di sekitar Klaten / Yogyakarta / Surakarta
  const LOCATIONS = [
    { name: 'Pabrik Principal (Beiersdorf)', type: 'factory', address: 'Jl. Raya Industri Kav. 12, Kawasan Industri', city: 'Malang', pic: 'Bagian Ekspedisi', phone: '0341-555-0101' },
    { name: 'Gudang PT Tiga Mutiara Prima', type: 'warehouse', address: 'Jl. Solo–Yogya Km 3 No. 45, Ngawonggo, Ceper', city: 'Klaten', pic: 'Kepala Gudang', phone: '0272-555-0145' },
  ];
  // Customer per channel — Key Account kirim ke DC (pusat distribusi), MT & GT langsung ke toko.
  // Nama toko MT & GT diambil dari data coverage (Data_Channel.xlsx), alamatnya contoh.
  const CUSTOMERS = {
    indomaret: [
      ['DC Indomaret Klaten', 'Jl. Pemuda Selatan No. 88', 'Klaten', 'Receiving DC'],
      ['DC Indomaret Yogyakarta', 'Jl. Ring Road Barat No. 14, Gamping', 'Sleman', 'Receiving DC'],
    ],
    alfamart: [
      ['DC Alfamart Yogyakarta', 'Jl. Ring Road Utara No. 21, Depok', 'Sleman', 'Receiving DC'],
      ['DC Alfamart Solo', 'Jl. Adi Sucipto No. 40, Colomadu', 'Karanganyar', 'Receiving DC'],
    ],
    mt: [
      ['Swalayan Mitra Sejahtera', 'Jl. Kaliurang Km 5 No. 9', 'Sleman', 'Bu Rina'],
    ],
    gt: [
      ['Toko Berkah Jaya', 'Jl. Veteran No. 17, Pasar Gede', 'Surakarta', 'Pak Slamet'],
    ],
  };
  const MT_ADDR = { 'Mirota Godean': ['Jl. Godean Km 4', 'Sleman'], 'Mirota Malioboro': ['Jl. Malioboro No. 12', 'Yogyakarta'], 'Mirota Kasihan': ['Jl. Bantul Km 5, Kasihan', 'Bantul'], 'Luwes 1': ['Jl. Slamet Riyadi No. 120', 'Surakarta'], 'Luwes 2': ['Jl. Ahmad Yani No. 55, Kartasura', 'Sukoharjo'] };
  const GT_CITY = (name) => {
    const known = ['Maumere', 'Cancar', 'Aimere', 'Karot', 'Ruteng', 'Waingapu', 'Lembor'];
    return known.find((c) => name.includes(c)) || pick(['Klaten', 'Boyolali', 'Wonosari', 'Wates', 'Sukoharjo']);
  };
  for (const name of Object.keys(COVERAGE_MT.stores)) {
    const [address, city] = MT_ADDR[name] || [`Jl. Raya No. ${between(1, 200)}`, 'Yogyakarta'];
    CUSTOMERS.mt.push([name, address, city, 'Kepala Toko']);
  }
  for (const name of Object.keys(COVERAGE_GT.stores)) {
    CUSTOMERS.gt.push([name, `Jl. Pasar No. ${between(1, 90)}`, GT_CITY(name), 'Pemilik Toko']);
  }
  let phoneNo = 100;
  for (const [account, list] of Object.entries(CUSTOMERS)) {
    for (const [name, address, city, pic] of list) {
      LOCATIONS.push({ name, type: 'customer', account, address, city, pic, phone: `0812-5550-${String(++phoneNo).padStart(4, '0')}` });
    }
  }
  const locs = await Location.bulkCreate(LOCATIONS);
  const factory = locs.find((l) => l.type === 'factory');
  const warehouse = locs.find((l) => l.type === 'warehouse');
  const customersOf = (acc) => locs.filter((l) => l.type === 'customer' && l.account === acc);
  const pickCustomer = (acc) => pick(customersOf(acc));
  const drivers = await User.findAll({ where: { role: 'driver' }, order: [['id', 'ASC']] });
  const adminUser = await User.findOne({ where: { username: 'admin' } });
  let driverTurn = 0;
  const nextDriver = () => drivers[driverTurn++ % drivers.length];

  // ---------- 3. Stok awal (3 tahun lalu) ----------
  const START = new Date(MONTHS[0]);
  const state = new Map(); // productId → { p, batches: [{ received, expired, qty }], pending: [], lastOrder }
  for (const p of products) {
    const need = dailyNeed(p.id, START);
    const qty = Math.max(10, Math.round(need * between(45, 70)));
    const expired = addMonths(START, between(6, 18));
    state.set(p.id, { p, batches: [{ received: addMonths(expired, -24), expired, qty }], pending: [], lastOrder: -99 });
  }
  const openingStock = new Map([...state].map(([id, s]) => [id, s.batches.reduce((a, b) => a + b.qty, 0)]));

  // 8 produk paling lambat laku → 1 kiriman besar yang expire-nya jatuh 3–60 hari dari sekarang,
  // sisanya belum habis terjual → muncul di "Expiring Stock" Dashboard
  const slowIds = products.map((p) => ({ id: p.id, need: dailyNeed(p.id, addMonths(today, -12)) }))
    .sort((a, b) => a.need - b.need).slice(0, 8).map((x) => x.id);
  const forced = new Map(); // productId → { day, expired }
  for (const id of slowIds) {
    const expired = addDays(today, between(3, 60));
    forced.set(id, { day: iso(addMonths(expired, -24)), expired });
  }

  // ---------- 4. Jalankan simulasi ----------
  const ltRows = [];       // Leadtime (inbound & outbound)
  const trackLogs = [];    // riwayat Order Tracking
  const moves = [];        // Kartu Stok (balance dihitung di akhir)
  const weekBucket = new Map(); // penjualan minggu ini per produk + channel
  let ltId = 0;
  let ship = 0;            // nomor urut surat jalan
  const shipNo = (prefix, d) => `${prefix}-${iso(d).replace(/-/g, '')}-${pad(++ship)}`;
  const trackedSince = addDays(today, -12);

  // Ambil stok FEFO (expire paling dekat dulu). Hasil: [{ expiredDate, qty }]
  const takeFEFO = (s, want) => {
    const used = [];
    s.batches.sort((a, b) => a.expired - b.expired);
    for (const b of s.batches) {
      if (want <= 0) break;
      const t = Math.min(want, b.qty);
      if (t <= 0) continue;
      b.qty -= t; want -= t;
      used.push({ expiredDate: iso(b.expired), qty: t });
    }
    s.batches = s.batches.filter((b) => b.qty > 0);
    return used;
  };
  const addBatch = (s, day, qty) => {
    const expired = addMonths(day, 24);
    const same = s.batches.find((b) => iso(b.expired) === iso(expired));
    if (same) same.qty += qty; else s.batches.push({ received: new Date(day), expired, qty });
    return iso(expired);
  };
  const flushWeek = (day, final = false) => {
    const at = clampNow(atHour(day, 17), 5);
    const from = addDays(day, -((day.getDay() + 6) % 7));
    for (const [key, w] of weekBucket) {
      const [pid, acc] = key.split('|');
      const top = Object.entries(w.batches).sort((a, b) => b[1] - a[1])[0];
      moves.push({
        productId: Number(pid), at, type: 'out', qty: w.qty, source: 'sales', expiredDate: top[0],
        note: `Sales to ${ACCOUNT_LABEL[acc]} · ${fmtRange(from, day)}` + (Object.keys(w.batches).length > 1
          ? ` · FEFO ${Object.entries(w.batches).map(([e, q]) => `${q} exp ${e.slice(0, 7)}`).join(', ')}` : ''),
        username: 'system',
      });
    }
    weekBucket.clear();
    if (final) return;
  };
  const mon = (d) => d.toLocaleDateString('en-GB', { month: 'short' });
  const fmtRange = (a, b) => (a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${mon(b)}` : `${a.getDate()} ${mon(a)}–${b.getDate()} ${mon(b)}`);

  // Pesan ke pabrik (Leadtime Inbound)
  const placeOrder = (s, day, qty, forceDelivered = false) => {
    const p = s.p;
    const monthPlans = accs.map((acc) => plan[`${acc}|${p.id}|${monthKey(day)}`]).filter(Boolean);
    const weight = monthPlans.reduce((a, x) => a + x.target, 0) || 1;
    let r = rand() * weight;
    const acc = (monthPlans.find((x) => (r -= x.target) <= 0) || monthPlans[0]).account;
    const cfg = ACCOUNTS[acc];
    const keluar = forceDelivered ? addDays(day, -between(9, 14)) : addDays(day, between(1, 3));
    const eta = forceDelivered ? new Date(day) : addDays(keluar, between(7, 18));
    let outcome = 'ontime';
    if (!forceDelivered) {
      if (rand() >= cfg.onTime) outcome = rand() < 0.65 ? 'late' : 'cancel';
    }
    const lateDays = outcome === 'late' ? between(4, 21) : 0;
    const arrive = outcome === 'cancel' ? null : addDays(eta, lateDays);
    const tracked = keluar >= trackedSince && rand() < 0.65; // ±2 minggu terakhir → sebagian besar ada driver & riwayat tracking
    const damaged = tracked && arrive && rand() < 0.3 ? between(1, 2) : 0;
    const id = ++ltId;
    const row = {
      id, brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: acc, direction: 'inbound',
      qtyOrder: qty, tanggalKeluarPabrik: iso(keluar), eta: iso(eta), status: 'On Process', notes: null, stockApplied: false,
      _arrive: arrive, _outcome: outcome, _late: lateDays, _tracked: tracked, _damaged: damaged, _orderDay: new Date(day),
    };
    ltRows.push(row);
    s.pending.push({ row, arriveKey: arrive ? iso(arrive) : null, etaKey: iso(eta) });
    s.lastOrder = day.getTime();
    return row;
  };

  const dayCount = Math.round((today - START) / 86400000);
  for (let i = 0; i <= dayCount; i++) {
    const day = addDays(START, i);
    const key = iso(day);
    const m = new Date(day.getFullYear(), day.getMonth(), 1, 12);
    const dom = day.getDate();
    const isLastDay = i === dayCount;

    for (const s of state.values()) {
      const p = s.p;
      // a. Kiriman kuat (produk slow moving)
      const f = forced.get(p.id);
      if (f && f.day === key) {
        let need = 0;
        for (let d = new Date(day); d < f.expired; d = addDays(d, 1)) need += dailyNeed(p.id, d < today ? d : addMonths(d, -12));
        placeOrder(s, day, Math.max(20, Math.round(need * 1.12)), true);
      }
      // b. Barang datang dari pabrik
      for (const pd of [...s.pending]) {
        const row = pd.row;
        if (pd.arriveKey === key) {
          const qtyIn = row.qtyOrder - row._damaged;
          const exp = addBatch(s, day, qtyIn);
          row.stockApplied = true;
          row._arrivedExp = exp;
          if (row._tracked) row.shipmentNo = shipNo('SJ', new Date(`${row.tanggalKeluarPabrik}T12:00:00`));
          moves.push({
            productId: p.id, at: clampNow(atHour(day, 11), 30), type: 'in', qty: qtyIn, source: 'inbound', expiredDate: exp,
            reference: row.shipmentNo || `Leadtime #${row.id}`, leadtimeId: row.id,
            note: row._late ? `Arrived ${row._late} days late` : 'Inbound received at warehouse',
            username: row._tracked ? '(driver)' : 'system', _row: row,
          });
          s.pending = s.pending.filter((x) => x !== pd);
        } else if (!pd.arriveKey && pd.etaKey === key) {
          s.pending = s.pending.filter((x) => x !== pd); // dibatalkan → tidak datang
        }
      }
      // c. Batch kedaluwarsa → dibuang
      for (const b of s.batches.filter((x) => x.expired < day && x.qty > 0)) {
        moves.push({ productId: p.id, at: atHour(b.expired, 7), type: 'out', qty: b.qty, source: 'expired', expiredDate: iso(b.expired), note: 'Expired — written off', username: 'system' });
        b.qty = 0;
      }
      s.batches = s.batches.filter((b) => b.qty > 0);

      // d. Penjualan hari ini ke tiap channel (urutan channel bergilir supaya adil kalau stok kurang)
      const order = accs.map((_, k) => accs[(k + i) % accs.length]);
      for (const acc of order) {
        const pl = plan[`${acc}|${p.id}|${monthKey(m)}`];
        if (!pl) continue;
        const want = dayShare(pl.target, dom, monthDays(m));
        if (want <= 0) continue;
        const used = takeFEFO(s, want);
        const got = used.reduce((a, u) => a + u.qty, 0);
        pl.shipped += got;
        if (!got) continue;
        // Sebagian pengiriman 5 hari terakhir dicatat sebagai Outbound ber-driver (Order Tracking)
        const recent = (today - day) / 86400000 <= 4;
        if (recent && got >= 4 && rand() < 0.045) {
          const id = ++ltId;
          const created = atHour(day, 7);
          const loadedAt = atHour(day, 9);
          if (loadedAt <= NOW) {
            const no = shipNo('DO', day);
            const row = {
              id, brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: acc, direction: 'outbound',
              qtyOrder: got, tanggalKeluarPabrik: iso(day), eta: iso(addDays(day, 1)), status: 'On Process', notes: null,
              stockApplied: true, stockBatches: JSON.stringify(used), shipmentNo: no, qtyLoaded: got,
              _outbound: true, _created: created, _loaded: loadedAt, _acc: acc, _cust: pickCustomer(acc),
            };
            ltRows.push(row);
            for (const u of used) {
              moves.push({ productId: p.id, at: loadedAt, type: 'out', qty: u.qty, source: 'outbound', expiredDate: u.expiredDate,
                reference: no, leadtimeId: id, note: `Outbound to ${row._cust.name}`, username: '(driver)', _row: row });
            }
            continue;
          }
          ltId--; // belum dimuat → tetap penjualan biasa
        }
        const bk = `${p.id}|${acc}`;
        const w = weekBucket.get(bk) || { qty: 0, batches: {} };
        w.qty += got;
        for (const u of used) w.batches[u.expiredDate] = (w.batches[u.expiredDate] || 0) + u.qty;
        weekBucket.set(bk, w);
      }

      // e. Stok tipis → pesan ke pabrik (titik pesan ulang ≈ kebutuhan 30 hari, karena kiriman bisa 1–3 minggu + telat)
      const need = dailyNeed(p.id, day);
      const stock = s.batches.reduce((a, b) => a + b.qty, 0);
      const pipeline = s.pending.reduce((a, x) => a + x.row.qtyOrder, 0);
      // produk slow moving: tetap pesan ulang seperti biasa, kecuali 30 hari menjelang kiriman besarnya
      const forcedLater = f && key < f.day && new Date(`${f.day}T12:00:00`) - day < 30 * 86400000;
      if (!isLastDay && !forcedLater && need > 0 && stock + pipeline < need * 30 && day.getTime() - s.lastOrder >= 5 * 86400000) {
        placeOrder(s, day, Math.max(10, Math.round(need * between(35, 50))));
      }
    }
    if (day.getDay() === 0 || isLastDay) flushWeek(day, isLastDay);
  }

  // ---------- 5. Status akhir Leadtime + Order Tracking ----------
  const fmtDays = (n) => `${n} hari`;
  for (const row of ltRows.filter((r) => r.direction === 'inbound')) {
    const eta = new Date(`${row.eta}T12:00:00`);
    const arrived = row.stockApplied;
    if (row._outcome === 'cancel') row.status = eta <= today ? 'Cancelled' : 'On Process';
    else if (row._outcome === 'late') row.status = arrived || eta < today ? 'Delayed' : 'On Process';
    else row.status = arrived ? 'Delivered' : 'On Process';
    if (row.status === 'Cancelled') row.notes = pick(CANCEL_NOTES);
    if (row.status === 'Delayed') row.notes = `${pick(DELAY_NOTES)}${arrived ? ` · tiba terlambat ${fmtDays(row._late)}` : ' · belum tiba'}`;
  }

  // Pengiriman ber-driver (2 minggu terakhir): rute, driver, tahap, dan riwayatnya
  for (const row of ltRows) {
    if (row.direction === 'inbound' && row._tracked && row.status !== 'Cancelled') {
      const driver = nextDriver();
      const created = atHour(row._orderDay, 9);
      const keluar = new Date(`${row.tanggalKeluarPabrik}T08:00:00`);
      const arrive = row._arrive ? atHour(row._arrive, 9) : null;
      const times = [created, keluar, new Date(keluar.getTime() + 2 * H), arrive, arrive && new Date(arrive.getTime() + H), arrive && new Date(arrive.getTime() + 1.75 * H)];
      let step = 1;
      for (let st = 2; st <= 6; st++) if (times[st - 1] && times[st - 1] <= NOW) step = st;
      if (row.stockApplied) step = 6; else if (step >= 4) step = 3; // stok belum masuk → belum check out
      Object.assign(row, {
        originId: factory.id, destinationId: warehouse.id, driverId: driver.id, trackingStep: step,
        shipmentNo: row.shipmentNo || (step >= 2 ? shipNo('SJ', keluar) : null),
        qtyLoaded: step >= 2 ? row.qtyOrder : null,
        qtyReceived: step >= 5 ? row.qtyOrder - row._damaged : null,
        qtyDamaged: step >= 5 ? row._damaged : null,
        receivedBy: step === 6 ? 'Pak Joko (Kepala Gudang)' : null,
      });
      for (let st = 1; st <= step; st++) {
        const by = st === 1 ? adminUser : driver;
        trackLogs.push({
          leadtimeId: row.id, event: 'step', step: st, label: stepLabel(st), userId: by.id, username: by.username,
          createdAt: clampNow(times[st - 1], 40 - st),
          qty: st === 1 ? row.qtyOrder : st === 2 ? row.qtyLoaded : st === 5 ? row.qtyReceived : null,
          note: st === 5 && row._damaged ? `${row._damaged} karton penyok saat bongkar` : st === 6 ? 'Diterima oleh: Pak Joko (Kepala Gudang)' : null,
          ...(st === 4 ? { latitude: -7.6531, longitude: 110.6735, accuracy: between(8, 25) } : {}),
        });
      }
      if (row.status === 'Delayed') {
        const at = clampNow(new Date((row.stockApplied ? arrive : NOW).getTime() - 20 * H), 50);
        trackLogs.push({ leadtimeId: row.id, event: 'issue', step: Math.min(step, 3), label: 'Issue Reported', note: row.notes.split(' · ')[0], userId: driver.id, username: driver.username, createdAt: at });
        if (row.stockApplied) row.status = 'Delivered'; // sudah check out → selesai (catatan terlambat tetap ada)
      }
      // nama driver di Kartu Stok
      for (const mv of moves.filter((x) => x._row === row)) { mv.username = driver.username; mv.reference = row.shipmentNo; }
    }
    if (row._outbound) {
      const driver = nextDriver();
      const cust = row._cust;
      const t = [row._created, row._loaded, new Date(row._loaded.getTime() + 1 * H), new Date(row._loaded.getTime() + 4 * H), new Date(row._loaded.getTime() + 4.5 * H), new Date(row._loaded.getTime() + 5 * H)];
      let step = 2;
      for (let st = 3; st <= 6; st++) if (t[st - 1] <= NOW) step = st;
      const short = step >= 5 && rand() < 0.3 ? 1 : 0;
      Object.assign(row, {
        originId: warehouse.id, destinationId: cust.id, driverId: driver.id, trackingStep: step,
        status: step === 6 ? 'Delivered' : 'On Process',
        qtyReceived: step >= 5 ? row.qtyLoaded - short : null, qtyDamaged: step >= 5 ? short : null,
        receivedBy: step === 6 ? cust.pic : null,
      });
      for (let st = 1; st <= step; st++) {
        const by = st === 1 ? adminUser : driver;
        trackLogs.push({
          leadtimeId: row.id, event: 'step', step: st, label: stepLabel(st), userId: by.id, username: by.username, createdAt: clampNow(t[st - 1], 30 - st),
          qty: st === 1 || st === 2 ? row.qtyOrder : st === 5 ? row.qtyReceived : null,
          note: st === 2 ? 'FEFO: ' + JSON.parse(row.stockBatches).map((u) => `${u.qty} ctn exp ${u.expiredDate}`).join(', ')
            : st === 5 && short ? '1 karton kurang saat dihitung customer' : st === 6 ? `Diterima oleh: ${cust.pic}` : null,
          ...(st === 4 ? { latitude: -7.7, longitude: 110.4, accuracy: between(8, 25) } : {}),
        });
      }
      for (const mv of moves.filter((x) => x._row === row)) mv.username = driver.username;
    }
  }

  // Contoh kendala di jalan: 1 inbound yang sedang dalam perjalanan dilaporkan driver (status Delayed)
  const onTheWay = ltRows.filter((r) => r.direction === 'inbound' && r.trackingStep === 3 && r.status === 'On Process').sort((a, b) => a.eta.localeCompare(b.eta))[0];
  if (onTheWay) {
    const driver = drivers.find((d) => d.id === onTheWay.driverId);
    onTheWay.status = 'Delayed';
    onTheWay.notes = 'Ban truk bocor di tol Solo–Kertosono, sedang diganti';
    trackLogs.push({ leadtimeId: onTheWay.id, event: 'issue', step: 3, label: 'Issue Reported', note: onTheWay.notes, userId: driver.id, username: driver.username, createdAt: clampNow(new Date(NOW.getTime() - 2 * H), 70), latitude: -7.5361, longitude: 111.6553, accuracy: 18 });
  }

  // Outbound baru dibuat admin, belum dimuat (stok belum berkurang, hanya "dipesan")
  for (const acc of ['indomaret', 'alfamart']) {
    const s = [...state.values()].filter((x) => carried[acc].some((c) => c.id === x.p.id))
      .sort((a, b) => b.batches.reduce((t, x) => t + x.qty, 0) - a.batches.reduce((t, x) => t + x.qty, 0))[acc === 'indomaret' ? 0 : 1];
    const free = s.batches.reduce((t, x) => t + x.qty, 0);
    const qty = Math.min(free, between(8, 20));
    if (qty < 1) continue;
    const id = ++ltId;
    const created = clampNow(new Date(NOW.getTime() - between(1, 3) * H), 10);
    const driver = nextDriver();
    ltRows.push({
      id, brandId: s.p.brandId, subBrandId: s.p.subBrandId, productId: s.p.id, account: acc, direction: 'outbound',
      qtyOrder: qty, tanggalKeluarPabrik: iso(today), eta: iso(addDays(today, 1)), status: 'On Process', notes: null, stockApplied: false,
      originId: warehouse.id, destinationId: pickCustomer(acc).id, driverId: driver.id, trackingStep: 1,
    });
    trackLogs.push({ leadtimeId: id, event: 'step', step: 1, label: stepLabel(1), userId: adminUser.id, username: adminUser.username, createdAt: created, qty });
  }

  await LeadtimeDelivery.bulkCreate(ltRows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith('_')))));
  await TrackingLog.bulkCreate(trackLogs.filter((l) => l.createdAt <= NOW));
  const inb = ltRows.filter((r) => r.direction === 'inbound');
  const cnt = (list) => list.reduce((c, x) => ({ ...c, [x.status]: (c[x.status] || 0) + 1 }), {});
  console.log(`[4/6] Leadtime inbound: ${inb.length} pesanan ke pabrik — ` + Object.entries(cnt(inb)).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`      Order Tracking: ${locs.length} lokasi, ${ltRows.filter((r) => r.driverId && r.direction === 'inbound').length} inbound + ${ltRows.filter((r) => r.direction === 'outbound').length} outbound ber-driver (${drivers.map((d) => d.username).join(', ')})`);

  // ---------- 6. Service Level & Forecast (dari hasil simulasi) ----------
  const sl = Object.values(plan).map((pl) => ({
    brandId: pl.brandId, subBrandId: pl.subBrandId, productId: pl.productId, account: pl.account, periodDate: iso(pl.m),
    totalSales: pl.total, actualSales: Math.min(pl.total, pl.shipped), loseSales: pl.total - Math.min(pl.total, pl.shipped),
    performance: pl.total > 0 ? Number(((Math.min(pl.total, pl.shipped) / pl.total) * 100).toFixed(2)) : 0,
  }));
  await ServiceLevelPerformance.bulkCreate(sl);
  await Forecast.bulkCreate(fc);
  const sumT = sl.reduce((a, r) => a + r.totalSales, 0);
  const sumA = sl.reduce((a, r) => a + r.actualSales, 0);
  console.log(`[5/6] Service Level & Forecast: ${sl.length} baris (${MONTHS.length} bulan) · pemenuhan rata-rata ${((sumA / sumT) * 100).toFixed(1)}%, lose sales ${sumT - sumA} karton`);

  // ---------- 7. Stock Distributor (sisa batch di akhir simulasi) + Kartu Stok ----------
  const priceOn = (p, date) => p.prices[date.getFullYear()] || p.harga;
  const sd = [];
  for (const s of state.values()) {
    const p = s.p;
    const last3 = MONTHS.slice(-4, -1).map((m) => accs.reduce((a, acc) => a + (plan[`${acc}|${p.id}|${monthKey(m)}`]?.shipped || 0), 0));
    const avgL3m = Math.round(last3.reduce((a, v) => a + v, 0) / 3);
    for (const b of s.batches.filter((x) => x.qty > 0).sort((a, c) => a.expired - c.expired)) {
      const row = {
        brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id,
        stockQuantity: b.qty, avgL3m, totalValue: b.qty * priceOn(p, b.received < START ? START : b.received),
        periodDate: iso(b.received < START ? START : b.received), expiredDate: iso(b.expired), lastUpdated: new Date(),
      };
      for (const account of accs) sd.push({ ...row, account }); // salinan identik per channel
    }
  }
  await StockDistributor.bulkCreate(sd);

  // Saldo Kartu Stok: diputar ulang urut waktu, mulai dari stok awal
  moves.forEach((mv, i) => { mv._seq = i; });
  moves.sort((a, b) => a.at - b.at || a._seq - b._seq);
  const running = new Map(openingStock);
  const userIdOf = Object.fromEntries((await User.findAll()).map((u) => [u.username, u.id]));
  const mvRows = moves.map((mv) => {
    const bal = running.get(mv.productId) + (mv.type === 'in' ? mv.qty : -mv.qty);
    running.set(mv.productId, bal);
    return {
      productId: mv.productId, expiredDate: mv.expiredDate || null, type: mv.type, qty: mv.qty, balance: bal, source: mv.source,
      reference: mv.reference || null, leadtimeId: mv.leadtimeId || null, note: mv.note || null,
      userId: userIdOf[mv.username] ?? null, username: mv.username === '(driver)' ? 'driver' : mv.username,
      createdAt: mv.at, updatedAt: mv.at,
    };
  });
  for (let k = 0; k < mvRows.length; k += 5000) await StockMovement.bulkCreate(mvRows.slice(k, k + 5000));
  // Cek: saldo akhir Kartu Stok harus sama dengan Stock Distributor
  const mismatch = [...state.values()].filter((s) => running.get(s.p.id) !== s.batches.reduce((a, b) => a + b.qty, 0)).length;
  const expiredRows = moves.filter((x) => x.source === 'expired').length;
  console.log(`[6/6] Stock Distributor: ${sd.length / accs.length} batch, ${slowIds.length} produk slow moving dengan expire dekat · Kartu Stok: ${mvRows.length} catatan (${expiredRows} batch kedaluwarsa dibuang)${mismatch ? ` · PERINGATAN: ${mismatch} produk tidak cocok` : ' · saldo cocok dengan stok ✓'}`);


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