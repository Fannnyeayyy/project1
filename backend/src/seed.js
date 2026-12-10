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
const { Location } = require('./models/tracking.model');
const { DeliveryNote, DeliveryStop, DeliveryLog, TruckPosition } = require('./models/deliveryNote.model');
const { preparePhotos } = require('./seed-photos');
const { TRUCK_CAPACITY, VEHICLE_TYPES, ETA_DAYS, CANCEL_AFTER_DAYS, POSITION_EVERY_MIN } = require('./utils/tracking.util');
const { Vehicle } = require('./models/vehicle.model');
const StockMovement = require('./models/stockMovement.model');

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
  ['driver4', 'driver123', 'driver'],
  ['driver5', 'driver123', 'driver'],
  ['driver6', 'driver123', 'driver'],
  ['driver7', 'driver123', 'driver'],
  ['driver8', 'driver123', 'driver'],
  ['driver9', 'driver123', 'driver'],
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
    'Kios Ceria Nusukan':           [1, 1, 1, 1, 1],
    'Kios Cintya Delanggu':         [1, 1, 0, 1, 0],
    'Kios Claudya Kartasura':       [1, 0, 1, 0, 1],
    'Kios Cristan Jongke':          [1, 1, 0, 1, 1],
    'Kios Cristin Boyolali':        [1, 1, 1, 1, 1],
    'Kios Dwi Sukoharjo':           [1, 0, 1, 0, 0],
    'Kios Damai Palur':             [1, 1, 0, 1, 1],
    'Kios Dealova Klaten':          [1, 1, 1, 1, 1],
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
    'Luwes Kestalan':   [1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
    'Luwes Nusukan':    [1, 1, 1, 0, 1, 1, 0, 1, 1, 0],
    'Luwes Lojiwetan':  [1, 1, 0, 1, 0, 1, 1, 0, 1, 0],
    'Luwes Gading':     [1, 1, 1, 0, 1, 0, 1, 1, 1, 1],
    'Luwes Honggowongso':[1, 1, 0, 1, 1, 1, 0, 1, 0, 1],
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
  // Aksi driver/admin di contoh "hari ini" dihitung mundur dari NOW. Kalau seed dijalankan malam (≥ 18.00),
  // NOW dipatok ke 17.30 hari ini supaya aksi tetap di jam kerja · REAL_NOW dipakai untuk GPS (truk tetap jalan malam hari).
  const REAL_NOW = new Date();
  const NOW = REAL_NOW.getHours() >= 18 ? new Date(new Date(REAL_NOW).setHours(17, 30, 0, 0)) : REAL_NOW;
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
  // Lokasi & koordinat ASLI dari Google Maps (Des 2026) — area kerja PT Tiga Mutiara Prima: Karesidenan Surakarta (Solo Raya).
  // Gudang = PT Tiga Mutiara Prima, Jl. Serut No. 21 Mojosongo, Solo. DC Indomaret & Alfamart = DC cabang Klaten yang asli.
  // Modern Trade = Luwes (supermarket lokal Solo) & Laris Kartasura. General Trade = kios / toko grosir di pasar-pasar Solo Raya
  // (nama kios contoh, titiknya pasar asli). Pabrik principal Beiersdorf di Malang tetap contoh.
  const LOCATIONS = [
    { name: 'Pabrik Principal (Beiersdorf)', type: 'factory', address: 'Jl. Raya Industri Kav. 12, Kawasan Industri', city: 'Malang', pic: 'Bagian Ekspedisi', phone: '0341-555-0101', latitude: -7.9666, longitude: 112.6326 },
    { name: 'Gudang PT Tiga Mutiara Prima', type: 'warehouse', address: 'Jl. Serut No. 21, Mojosongo, Kec. Jebres', city: 'Surakarta', pic: 'Kepala Gudang', phone: '0271-856064', latitude: -7.538842, longitude: 110.832566 },
  ];
  // Customer per channel — Key Account kirim ke DC (pusat distribusi), MT & GT langsung ke toko.
  // [nama, alamat, kota, PIC, lat, lng]
  const CUSTOMERS = {
    indomaret: [
      ['DC Indomaret Klaten', 'Petung, Blanceran, Kec. Karanganom', 'Klaten', 'Receiving DC', -7.663107, 110.663054],
    ],
    alfamart: [
      ['DC Alfamart Klaten', 'Jl. Raya Solo–Yogyakarta Km 22, Sekaran, Banaran, Kec. Delanggu', 'Klaten', 'Receiving DC', -7.639101, 110.691417],
    ],
    mt: [
      ['Luwes Kestalan', 'Jl. Letjen S. Parman, Kestalan, Kec. Banjarsari', 'Surakarta', 'Kepala Toko', -7.561082, 110.823899],
      ['Luwes Nusukan', 'Jl. Sriwijaya Utara IV No. 7, Nusukan, Kec. Banjarsari', 'Surakarta', 'Kepala Toko', -7.541760, 110.820297],
      ['Luwes Lojiwetan', 'Jl. Kapten Mulyadi No. 105, Kedung Lumbu, Kec. Pasar Kliwon', 'Surakarta', 'Kepala Toko', -7.573401, 110.833406],
      ['Luwes Gading', 'Jl. Veteran No. 50, Gajahan, Kec. Pasar Kliwon', 'Surakarta', 'Kepala Toko', -7.583130, 110.824949],
      ['Luwes Honggowongso', 'Jl. Honggowongso, Sriwedari, Kec. Laweyan', 'Surakarta', 'Kepala Toko', -7.569072, 110.817087],
      ['Supermarket Laris Kartasura', 'Jl. A. Yani No. 14, Kartasura', 'Sukoharjo', 'Kepala Toko', -7.550810, 110.737914],
    ],
    gt: [
      ['Toko Berkah Jaya', 'Pasar Legi, Jl. Letjen S. Parman No. 19, Setabelan, Kec. Banjarsari', 'Surakarta', 'Pak Slamet', -7.562655, 110.824722],
      ['Toko Anwar', 'Pasar Legi (sisi utara), Kestalan, Kec. Banjarsari', 'Surakarta', 'Pemilik Toko', -7.561443, 110.822986],
      ['Toko Budi', 'Pasar Gede, Jl. Jend. Urip Sumoharjo, Sudiroprajan, Kec. Jebres', 'Surakarta', 'Pemilik Toko', -7.569377, 110.831556],
      ['Kios Ceria Nusukan', 'Pasar Nusukan, Jl. Kapten Piere Tendean No. 87B, Kec. Banjarsari', 'Surakarta', 'Pemilik Toko', -7.547074, 110.821048],
      ['Kios Cristan Jongke', 'Pasar Jongke, Jl. Dr. Rajiman, Pajang, Kec. Laweyan', 'Surakarta', 'Pemilik Toko', -7.567553, 110.789299],
      ['Kios Claudya Kartasura', 'Pasar Kartasura, Jl. Kartasura–Sambon, Kartasura', 'Sukoharjo', 'Pemilik Toko', -7.551747, 110.740462],
      ['Kios Dwi Sukoharjo', 'Pasar Ir. Soekarno, Gawanan, Kec. Sukoharjo', 'Sukoharjo', 'Pemilik Toko', -7.678919, 110.841205],
      ['Kios Damai Palur', 'Pasar Palur, Jl. Raya Terminal Palur, Ngringo, Kec. Jaten', 'Karanganyar', 'Pemilik Toko', -7.566359, 110.873277],
      ['Kios Cristin Boyolali', 'Pasar Kota Boyolali, Jl. Simo–Ampel, Siswodipuran', 'Boyolali', 'Pemilik Toko', -7.534852, 110.601921],
      ['Kios Cintya Delanggu', 'Pasar Delanggu, Jl. Solo–Jogja, Gatak, Kec. Delanggu', 'Klaten', 'Pemilik Toko', -7.620983, 110.699257],
      ['Kios Dealova Klaten', 'Pasar Gedhe Klaten, Jl. Cendrawasih, Tegalmulyo, Kec. Klaten Tengah', 'Klaten', 'Pemilik Toko', -7.703728, 110.603361],
    ],
  };
  // Semua toko di data coverage wajib punya alamat di atas
  for (const [acc, cov] of [['mt', COVERAGE_MT], ['gt', COVERAGE_GT]]) {
    for (const name of Object.keys(cov.stores)) {
      if (!CUSTOMERS[acc].some(([n]) => n === name)) throw new Error(`Alamat toko ${name} belum ada di CUSTOMERS.${acc}`);
    }
  }
  const COORD = Object.fromEntries(LOCATIONS.map((l) => [l.name, [l.latitude, l.longitude]])); // nama lokasi → [lat, lng]
  const alongRoute = (a, b, f) => ({ latitude: +(a[0] + (b[0] - a[0]) * f + (rand() - 0.5) * 0.01).toFixed(6), longitude: +(a[1] + (b[1] - a[1]) * f + (rand() - 0.5) * 0.01).toFixed(6) });
  const gpsNear = (name) => { const [la, lo] = COORD[name] || COORD[LOCATIONS[1].name]; return { latitude: +(la + (rand() - 0.5) * 0.004).toFixed(6), longitude: +(lo + (rand() - 0.5) * 0.004).toFixed(6) }; };
  let phoneNo = 100;
  for (const [account, list] of Object.entries(CUSTOMERS)) {
    for (const [name, address, city, pic, latitude, longitude] of list) {
      COORD[name] = [latitude, longitude];
      LOCATIONS.push({ name, type: 'customer', account, address, city, pic, latitude, longitude, phone: `0812-5550-${String(++phoneNo).padStart(4, '0')}` });
    }
  }
  const locs = await Location.bulkCreate(LOCATIONS);
  const factory = locs.find((l) => l.type === 'factory');
  const warehouse = locs.find((l) => l.type === 'warehouse');
  const customersOf = (acc) => locs.filter((l) => l.type === 'customer' && l.account === acc);
  const pickCustomer = (acc) => pick(customersOf(acc));
  const drivers = await User.findAll({ where: { role: 'driver' }, order: [['id', 'ASC']] });
  const adminUser = await User.findOne({ where: { username: 'admin' } });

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
  // Sell In  : pesanan ke pabrik dikumpulkan 2× seminggu (Senin & Kamis), digabung jadi truk (maks. TRUCK_CAPACITY karton = Wingbox)
  //            → 1 truk = 1 Surat Jalan berisi banyak SKU. Pabrik memproses 5–12 hari, perjalanan 1–3 hari.
  // Sell Out : penjualan harian dicatat per minggu; 3 hari terakhir + hari ini dibuat Surat Jalan ber-driver (ada yang multi-drop)
  const ltRows = [];      // item SKU (tabel leadtime) — Sell In & Sell Out
  const notes = [];       // Surat Jalan
  const moves = [];       // Kartu Stok (saldo dihitung di akhir)
  const weekBucket = new Map(); // penjualan minggu ini per produk + channel
  let ltId = 0; let sjId = 0; let stopSeqId = 0;
  const sjSeq = {};
  const sjNoFor = (d) => { const k = iso(d).replace(/-/g, ''); sjSeq[k] = (sjSeq[k] || 0) + 1; return `SJ-${k}-${String(sjSeq[k]).padStart(3, '0')}`; };
  const FM_REASONS = ['Banjir di jalur Ngawi–Sragen', 'Jalan longsor di jalur Malang–Kediri', 'Penutupan jalan karena bencana', 'Kecelakaan beruntun, jalan ditutup polisi'];
  const ETA_REASONS = ['Macet parah di tol', 'Truk mogok, menunggu montir', 'Ban truk bocor, ganti ban di jalan', 'Antre bongkar di gudang', 'Muatan pabrik terlambat siap'];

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
  const mon = (d) => d.toLocaleDateString('en-GB', { month: 'short' });
  const fmtRange = (a, b) => (a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${mon(b)}` : `${a.getDate()} ${mon(a)}–${b.getDate()} ${mon(b)}`);
  const flushWeek = (day) => {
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
  };

  // ── Sell In: 1 truk = 1 SJ. entries: [{ s, qty }]
  // Pesanan hanya untuk hari itu → truk berangkat di hari pesan, ETA = berangkat + ETA_DAYS (3).
  // Hasil: tepat waktu · telat (tiba sebelum hari ke-10, driver isi alasan) · overdue (hari ke-10 belum tiba →
  // batal otomatis, truk balik ke pabrik) · cancel (dibatalkan admin sebelum berangkat).
  const makeSellInTruck = (orderDate, entries, forced = false, force = null) => {
    const keluar = forced ? addDays(orderDate, -ETA_DAYS) : new Date(orderDate); // kiriman besar: tiba tepat di hari yang dibutuhkan
    const eta = addDays(keluar, ETA_DAYS);
    const onTime = entries.reduce((a, e) => a + ACCOUNTS[e.acc].onTime, 0) / entries.length;
    let outcome = force || 'ontime';
    if (!force && !forced && rand() >= onTime) { const r = rand(); outcome = r < 0.82 ? 'late' : r < 0.9 ? 'overdue' : 'cancel'; }
    const lateDays = outcome === 'late' ? between(1, CANCEL_AFTER_DAYS - ETA_DAYS - 1) : 0; // tiba paling lambat hari ke-9
    const arrive = outcome === 'cancel' || outcome === 'overdue' ? null
      : outcome === 'late' ? addDays(eta, lateDays) : forced ? eta : addDays(keluar, between(1, ETA_DAYS));
    const note = {
      id: ++sjId, sjNo: sjNoFor(keluar), direction: 'inbound', originId: factory.id, departDate: iso(keluar),
      trackingStep: 1, status: 'On Process', stockApplied: false, fmStatus: 'none', autoCancelled: false,
      _order: keluar, _keluar: keluar, _eta: eta, _arrive: arrive, _outcome: outcome, _late: lateDays, _items: [],
      _cutoff: addDays(keluar, CANCEL_AFTER_DAYS),
    };
    note._stops = [{ id: ++stopSeqId, deliveryNoteId: note.id, seq: 1, destinationId: warehouse.id, eta: iso(eta), etaOriginal: iso(eta), status: 'pending', _dest: warehouse }];
    for (const e of entries) {
      const p = e.s.p;
      const row = {
        id: ++ltId, brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: e.acc, direction: 'inbound',
        qtyOrder: e.qty, tanggalKeluarPabrik: iso(keluar), eta: iso(eta), status: 'On Process', notes: null, stockApplied: false,
        deliveryNoteId: note.id, stopId: note._stops[0].id, originId: factory.id, destinationId: warehouse.id, shipmentNo: note.sjNo,
      };
      ltRows.push(row);
      note._items.push(row);
      // overdue: dianggap masih di jalan sampai batal otomatis di hari ke-10
      e.s.pending.push({ row, note, arriveKey: arrive ? iso(arrive) : null, etaKey: iso(outcome === 'overdue' ? note._cutoff : eta) });
    }
    notes.push(note);
    return note;
  };
  const accountFor = (p, day) => { // channel item Sell In: sebanding permintaan bulan itu
    const mp = accs.map((acc) => plan[`${acc}|${p.id}|${monthKey(day)}`]).filter(Boolean);
    const weight = mp.reduce((a, x) => a + x.target, 0) || 1;
    let r = rand() * weight;
    return (mp.find((x) => (r -= x.target) <= 0) || mp[0]).account;
  };
  const dispatchQueue = (day, queue) => { // first-fit ke truk, maks. TRUCK_CAPACITY karton
    const trucks = [];
    for (const e of queue.sort((a, b) => b.qty - a.qty)) {
      const t = trucks.find((x) => x.total + e.qty <= TRUCK_CAPACITY);
      if (t) { t.list.push(e); t.total += e.qty; } else trucks.push({ list: [e], total: e.qty });
    }
    for (const t of trucks) makeSellInTruck(day, t.list);
  };

  // ── Sell Out ber-SJ (3 hari terakhir): SKU yang terjual hari itu ke tujuan ini masuk ke SJ-nya
  const soTemplates = new Map(); // `${tgl}|${acc}|${pid}` → { note, stop }
  const topCarried = (acc, n, offset) => [...carried[acc]].sort((a, b) => dailyNeed(b.id, today) - dailyNeed(a.id, today)).slice(offset, offset + n);
  const newSellOut = (day, defs) => {
    const note = {
      id: ++sjId, sjNo: sjNoFor(day), direction: 'outbound', originId: warehouse.id, departDate: iso(day),
      trackingStep: 1, status: 'On Process', stockApplied: false, fmStatus: 'none', _day: new Date(day), _items: [], _stops: [],
    };
    defs.forEach((d, i) => {
      const eta = iso(addDays(day, ETA_DAYS)); // ETA otomatis H+3, tiba di hari yang sama = tepat waktu
      const stop = { id: ++stopSeqId, deliveryNoteId: note.id, seq: i + 1, destinationId: d.cust.id, account: d.acc, eta, etaOriginal: eta, status: 'pending', _dest: d.cust };
      note._stops.push(stop);
      for (const p of d.products) soTemplates.set(`${iso(day)}|${d.acc}|${p.id}`, { note, stop });
    });
    notes.push(note);
    return note;
  };
  for (let k = 3; k >= 1; k--) {
    const d = addDays(today, -k);
    const accA = k % 2 ? 'indomaret' : 'alfamart';
    newSellOut(d, [{ acc: accA, cust: pickCustomer(accA), products: topCarried(accA, 4, k) }]);
    const mt = [...customersOf('mt')].sort(() => rand() - 0.5);
    newSellOut(d, [
      { acc: 'mt', cust: mt[0], products: topCarried('mt', 2, k) },
      { acc: 'mt', cust: mt[1], products: topCarried('mt', 2, k + 5) },
      { acc: 'gt', cust: pickCustomer('gt'), products: topCarried('gt', 2, k) },
    ]);
  }

  const dayCount = Math.round((today - START) / 86400000);
  for (let i = 0; i <= dayCount; i++) {
    const day = addDays(START, i);
    const key = iso(day);
    const m = new Date(day.getFullYear(), day.getMonth(), 1, 12);
    const dom = day.getDate();
    const isLastDay = i === dayCount;
    const queue = [];

    for (const s of state.values()) {
      const p = s.p;
      // a. Kiriman besar (produk slow moving) — 1 truk sendiri
      const f = forced.get(p.id);
      if (f && f.day === key) {
        let need = 0;
        for (let d = new Date(day); d < f.expired; d = addDays(d, 1)) need += dailyNeed(p.id, d < today ? d : addMonths(d, -12));
        makeSellInTruck(day, [{ s, qty: Math.max(20, Math.round(need * 1.12)), acc: accountFor(p, day) }], true);
        s.lastOrder = day.getTime();
      }
      // b. Barang datang dari pabrik (cek per SKU: kurang & rusak tidak masuk stok)
      for (const pd of [...s.pending]) {
        const row = pd.row;
        if (pd.arriveKey === key) {
          const short = rand() < 0.011 ? Math.min(row.qtyOrder, between(1, 2)) : 0;
          const damaged = rand() < 0.019 ? Math.min(row.qtyOrder - short, between(1, 3)) : 0;
          Object.assign(row, { qtyLoaded: row.qtyOrder, qtyShort: short, qtyDamaged: damaged, qtyReceived: row.qtyOrder - short - damaged, stockApplied: true });
          const exp = addBatch(s, day, row.qtyReceived);
          moves.push({
            productId: p.id, at: clampNow(atHour(day, 10, 30), 30), type: 'in', qty: row.qtyReceived, source: 'inbound', expiredDate: exp,
            reference: pd.note.sjNo, leadtimeId: row.id, deliveryNoteId: pd.note.id,
            note: pd.note._late ? `Sell In arrived ${pd.note._late} days late` : 'Sell In received at warehouse', username: '(driver)', _note: pd.note,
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
        const tk = soTemplates.get(`${key}|${acc}|${p.id}`);
        if (tk) { // terkirim lewat Surat Jalan ber-driver
          const otw = atHour(day, 8);
          const row = {
            id: ++ltId, brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: acc, direction: 'outbound',
            qtyOrder: got, qtyLoaded: got, tanggalKeluarPabrik: key, eta: tk.stop.eta, status: 'On Process', notes: null,
            stockApplied: true, stockBatches: JSON.stringify(used), deliveryNoteId: tk.note.id, stopId: tk.stop.id,
            originId: warehouse.id, destinationId: tk.stop.destinationId, shipmentNo: tk.note.sjNo, _plan: pl,
          };
          ltRows.push(row);
          tk.note._items.push(row);
          tk.note.stockApplied = true;
          for (const u of used) {
            moves.push({ productId: p.id, at: otw, type: 'out', qty: u.qty, source: 'outbound', expiredDate: u.expiredDate,
              reference: tk.note.sjNo, leadtimeId: row.id, deliveryNoteId: tk.note.id, note: `Sell Out to ${tk.stop._dest.name}`, username: '(driver)', _note: tk.note });
          }
          continue;
        }
        const bk = `${p.id}|${acc}`;
        const w = weekBucket.get(bk) || { qty: 0, batches: {} };
        w.qty += got;
        for (const u of used) w.batches[u.expiredDate] = (w.batches[u.expiredDate] || 0) + u.qty;
        weekBucket.set(bk, w);
      }

      // e. Stok tipis → masuk daftar pesanan ke pabrik (dikirim Senin & Kamis; darurat kalau sisa < 7 hari)
      const need = dailyNeed(p.id, day);
      const stock = s.batches.reduce((a, b) => a + b.qty, 0);
      const pipeline = s.pending.reduce((a, x) => a + x.row.qtyOrder, 0);
      const forcedLater = f && key < f.day && new Date(`${f.day}T12:00:00`) - day < 30 * 86400000;
      const orderDay = day.getDay() === 1 || day.getDay() === 4 || stock < need * 7;
      if (!isLastDay && orderDay && !forcedLater && need > 0 && stock + pipeline < need * 34 && day.getTime() - s.lastOrder >= 3 * 86400000) {
        queue.push({ s, qty: Math.max(10, Math.round(need * between(35, 50))), acc: accountFor(p, day) });
        s.lastOrder = day.getTime();
      }
    }
    if (queue.length) dispatchQueue(day, queue);
    if (day.getDay() === 0 || isLastDay) flushWeek(day);
  }

  // ── Sell Out hari ini (dibuat admin pagi ini, stok diambil dari sisa gudang)
  const freeOf = (s) => s.batches.reduce((a, b) => a + b.qty, 0);
  const todaySO = [];
  const makeTodaySO = (defs) => {
    const note = newSellOut(today, defs.map((d) => ({ ...d, products: [] })));
    note._today = true;
    defs.forEach((d, idx) => {
      for (const p of d.products) {
        const s = state.get(p.id);
        const qty = Math.min(freeOf(s) - (s._reserved || 0), Math.max(2, Math.round(dailyNeed(p.id, today) * 1.5)));
        if (qty < 1) continue;
        s._reserved = (s._reserved || 0) + qty;
        const row = {
          id: ++ltId, brandId: p.brandId, subBrandId: p.subBrandId, productId: p.id, account: d.acc, direction: 'outbound',
          qtyOrder: qty, tanggalKeluarPabrik: iso(today), eta: note._stops[idx].eta, status: 'On Process', notes: null, stockApplied: false,
          deliveryNoteId: note.id, stopId: note._stops[idx].id, originId: warehouse.id, destinationId: note._stops[idx].destinationId,
          shipmentNo: note.sjNo, _plan: plan[`${d.acc}|${p.id}|${monthKey(today)}`],
        };
        ltRows.push(row);
        note._items.push(row);
      }
    });
    todaySO.push(note);
    return note;
  };
  const withStock = (acc, n, offset) => topCarried(acc, n + 6, offset).filter((p) => freeOf(state.get(p.id)) >= 4).slice(0, n);
  makeTodaySO([{ acc: 'indomaret', cust: pickCustomer('indomaret'), products: withStock('indomaret', 3, 0) }])._anchor = new Date(NOW.getTime() - 6 * H); // sudah selesai
  const mtToday = [...customersOf('mt')].sort(() => rand() - 0.5);
  const gtToday = [...customersOf('gt')].sort(() => rand() - 0.5);
  makeTodaySO([
    { acc: 'mt', cust: mtToday[0], products: withStock('mt', 2, 3) },
    { acc: 'gt', cust: gtToday[0], products: withStock('gt', 2, 0) },
    { acc: 'gt', cust: gtToday[1], products: withStock('gt', 2, 4) },
  ])._anchor = new Date(NOW.getTime() - 5 * H); // multi-drop: tujuan 1 selesai, sedang menuju tujuan 2
  makeTodaySO([{ acc: 'alfamart', cust: pickCustomer('alfamart'), products: withStock('alfamart', 3, 2) }])._waiting = true;

  // ---------- 5. Tahap, status, driver, dan riwayat tiap Surat Jalan ----------
  const PLATES = ['AD 8123 KA', 'AD 8456 KB', 'AD 8789 KC', 'AD 9012 KD', 'AD 9345 KE'];
  const plateOf = Object.fromEntries(drivers.map((d, i) => [d.id, PLATES[i % PLATES.length]]));
  const busyUntil = new Map(drivers.map((d) => [d.id, 0]));
  // driver yang paling cepat bebas (1 driver = 1 SJ aktif)
  const takeDriver = (from, until) => {
    const free = drivers.filter((d) => busyUntil.get(d.id) <= from.getTime());
    const d = (free.length ? free : [...drivers]).sort((a, b) => busyUntil.get(a.id) - busyUntil.get(b.id))[0];
    busyUntil.set(d.id, Math.max(busyUntil.get(d.id), until.getTime()));
    return d;
  };
  const sjLogs = [];
  const addLog = (note, at, entry) => { if (at <= NOW) sjLogs.push({ deliveryNoteId: note.id, createdAt: at, updatedAt: at, ...entry }); };
  const priceOn = (p, date) => p.prices[date.getFullYear()] || p.harga;
  const productOf = new Map(products.map((p) => [p.id, p]));
  const lossOf = (items, date) => items.reduce((a, it) => a + ((it.qtyShort || 0) + (it.qtyDamaged || 0)) * priceOn(productOf.get(it.productId), date), 0);
  const finishNote = (note, at) => {
    const ordered = note._items.reduce((a, x) => a + x.qtyOrder, 0);
    const received = note._items.reduce((a, x) => a + (x.qtyReceived || 0), 0);
    note.lossValue = lossOf(note._items, at);
    note.penalty = note.lossValue > 1000000 ? Math.round(note.lossValue * 0.1) : 0;
    note.status = received < ordered ? 'Delivered - Short' : 'Delivered';
    note.trackingStep = 8;
    note.completedAt = at;
    return { ordered, received };
  };

  // Demo (selalu ada, jam berapa pun seed dijalankan). Dibuat di luar simulasi stok — barangnya belum / tidak pernah
  // masuk gudang, jadi saldo stok tetap cocok:
  //   1. Delayed  : berangkat 5 hari lalu, ETA 2 hari lalu, belum tiba · alasan driver · force majeure menunggu admin
  //   2. Returning: berangkat 10 hari lalu, hari ini batal otomatis · truk sedang membawa barang balik ke pabrik
  //   3. Delayed  : berangkat 4 hari lalu, ETA kemarin, ban bocor (bukan force majeure → tetap dihitung KPI driver)
  //   4. Cancelled: pesanan hari ini dibatalkan admin sebelum truk berangkat
  //   5. Bongkar  : berangkat kemarin, baru tiba di gudang ±40 menit lalu, sedang bongkar & cek barang (pin hijau di Live Map)
  {
    const topStates = [...state.values()].sort((a, b) => dailyNeed(b.p.id, today) - dailyNeed(a.p.id, today));
    const demo = (daysAgo, force, extra, offset) => {
      const keluar = addDays(today, -daysAgo);
      const entries = topStates.slice(offset, offset + 3)
        .map((st) => ({ s: st, qty: Math.max(20, Math.round(dailyNeed(st.p.id, today) * between(8, 12))), acc: accountFor(st.p, keluar) }));
      return Object.assign(makeSellInTruck(keluar, entries, false, force), extra);
    };
    demo(5, 'late', { _arrive: null, _late: 0, _reason: 'Banjir di jalur Ngawi–Sragen, truk tertahan sejak kemarin', _fm: 'requested' }, 0);
    demo(CANCEL_AFTER_DAYS, 'overdue', { _returnIn: 2, _reason: 'Truk mogok di Nganjuk, menunggu suku cadang dari Surabaya' }, 3);
    demo(ETA_DAYS + 1, 'late', { _arrive: null, _late: 0, _reason: 'Ban truk bocor di tol Ngawi, ganti ban di bengkel terdekat' }, 6);
    demo(0, 'cancel', {}, 9);
    demo(1, 'ontime', { _arrive: today, _unloading: true }, 12);
  }

  // urut berdasarkan waktu driver mulai bertugas, supaya jadwal driver tidak bentrok
  const startOf = (n) => (n.direction === 'inbound' ? atHour(n._keluar, 8) : atHour(n._day, 6, 30));
  for (const note of [...notes].sort((a, b) => startOf(a) - startOf(b))) {
    if (!note._items.length) { note._drop = true; continue; }
    const by = (u) => ({ userId: u.id, username: u.username });
    const sys = { userId: null, username: 'system' };
    const adm = by(adminUser);

    if (note.direction === 'inbound') {
      const k = note._keluar;
      const t = { created: atHour(k, 7, 30), assign: atHour(k, 7, 45), accept: atHour(k, 8), load: atHour(k, 9), verify: atHour(k, 9, 30), otw: atHour(k, 10) };
      const arrived = note._items[0].stockApplied; // datang sebelum / hari ini (dari simulasi stok)
      const tArrive = note._arrive ? atHour(note._arrive, 9) : null;
      const tDone = note._arrive ? atHour(note._arrive, 10, 30) : null;
      const tLate = atHour(addDays(note._eta, 1), 0, 5);          // sistem: ETA terlewat
      const tCancel = atHour(note._cutoff, 0, 10);                 // sistem: batal otomatis hari ke-10
      const tReturn = atHour(addDays(note._cutoff, note._returnIn ?? between(1, 2)), 15); // truk sampai lagi di pabrik
      const totalQty = note._items.reduce((a, x) => a + x.qtyOrder, 0);
      addLog(note, clampNow(t.created, 30), { event: 'step', step: 1, label: 'SJ Created', qty: totalQty, note: `Auto-created from Sell In order · ${note._items.length} SKU`, ...sys });

      if (note._outcome === 'cancel') { // dibatalkan admin pagi itu sebelum berangkat
        const at = atHour(k, 7, 40);
        if (at <= NOW) {
          note.status = 'Cancelled'; note.notes = pick(CANCEL_NOTES); note.completedAt = at;
          addLog(note, at, { event: 'cancel', step: 1, label: 'Cancelled', note: note.notes, ...adm });
          for (const it of note._items) it.status = 'Cancelled';
          continue;
        }
      }
      if (t.accept > NOW) continue; // pesanan hari ini, belum berangkat — admin memilih driver & truk
      const overdue = note._outcome === 'overdue';
      const until = arrived ? tDone : overdue && tReturn <= NOW ? tReturn : new Date(NOW.getTime() + 30 * 86400000);
      const d = takeDriver(t.accept, until);
      note.driverId = d.id; note.vehiclePlate = plateOf[d.id];
      addLog(note, t.assign, { event: 'admin', step: 1, label: 'Driver Assigned', note: `${d.username} · ${note.vehiclePlate}`, ...adm });
      const steps = [[2, t.accept, 'Accepted by Driver', `${note._items.length} SKU diperiksa & diterima`, totalQty],
        [3, t.load, 'Loaded', 'Semua SKU sesuai SJ', totalQty], [4, t.verify, 'SJ Verified', 'Diverifikasi bersama Bagian Ekspedisi pabrik', null],
        [5, t.otw, 'On The Way', null, null]];
      for (const [st, at, label, txt, qty] of steps) {
        if (at > NOW) break;
        note.trackingStep = st;
        if (st === 3) for (const it of note._items) it.qtyLoaded = it.qtyOrder;
        addLog(note, at, { event: 'step', step: st, label, note: txt, qty, ...by(d) });
      }
      const stop = note._stops[0];
      const late = note._outcome === 'late' || overdue;
      // ±25% keterlambatan karena force majeure (bencana / jalan ditutup) → alasan telat = alasan FM, lalu disetujui admin.
      // Sisanya alasan biasa (macet, mogok, ban bocor, …) → tanggung jawab driver, tidak diajukan FM.
      const fmCase = late && !note._reason && !note._fm && rand() < 0.25;
      const reason = note._reason || pick(fmCase ? FM_REASONS : ETA_REASONS);
      // Lewat ETA → sistem menandai Delayed, driver wajib menulis alasan sebelum lanjut
      if (late && note.trackingStep >= 5 && tLate <= NOW) {
        addLog(note, tLate, { event: 'late', step: 5, stopId: stop.id, label: 'Past ETA',
          note: `${warehouse.name}: ETA ${stop.eta} terlewat · driver wajib isi alasan · batal otomatis ${iso(note._cutoff)}`, ...sys });
        const tReason = clampNow(atHour(addDays(note._eta, 1), 8), 20);
        addLog(note, tReason, { event: 'lateReason', step: 5, stopId: stop.id, label: 'Delay Explained', note: `${warehouse.name} (ETA ${stop.eta}): ${reason}`,
          ...alongRoute(COORD[factory.name], COORD[warehouse.name], 0.35 + rand() * 0.5), accuracy: between(10, 30), ...by(d) });
        // force majeure: demo menunggu admin; sebagian riwayat disetujui (tidak dihitung KPI)
        if (note._fm === 'requested') {
          note.fmStatus = 'requested'; note.fmReason = reason;
          addLog(note, new Date(tReason.getTime() + 0.5 * H), { event: 'fm', step: 5, label: 'Force Majeure Requested', note: reason, ...by(d) });
        } else if (fmCase) {
          note.fmStatus = 'approved'; note.fmReason = reason;
          addLog(note, new Date(tReason.getTime() + 0.5 * H), { event: 'fm', step: 5, label: 'Force Majeure Requested', note: note.fmReason, ...by(d) });
          addLog(note, new Date(tReason.getTime() + 2 * H), { event: 'fm', step: 5, label: 'Force Majeure Approved', note: 'Tidak dihitung pelanggaran KPI', ...adm });
        }
      }
      if (note._unloading && note.trackingStep >= 5) { // demo: sudah check in di gudang, belum selesai bongkar (stok belum masuk)
        const at = new Date(NOW.getTime() - 40 * 60000);
        stop.status = 'arrived'; stop.arrivedAt = at; note.trackingStep = 6;
        addLog(note, at, { event: 'step', step: 6, stopId: stop.id, label: `Arrived (Check In) — ${warehouse.name}`, ...gpsNear(warehouse.name), accuracy: between(8, 25), ...by(d) });
      } else if (arrived) {
        stop.status = 'done'; stop.arrivedAt = tArrive; stop.doneAt = tDone; stop.receivedBy = 'Pak Joko (Kepala Gudang)';
        addLog(note, clampNow(tArrive, 20), { event: 'step', step: 6, stopId: stop.id, label: `Arrived (Check In) — ${warehouse.name}`, ...gpsNear(warehouse.name), accuracy: between(8, 25), ...by(d) });
        const sh = note._items.reduce((a, x) => a + x.qtyShort, 0);
        const dm = note._items.reduce((a, x) => a + x.qtyDamaged, 0);
        const { ordered, received } = finishNote(note, tDone);
        addLog(note, clampNow(tDone, 19), { event: 'step', step: 7, stopId: stop.id, label: `Unloading & Inspection — ${warehouse.name}`, qty: received,
          note: [`Diterima oleh ${stop.receivedBy}`, sh ? `kurang ${sh}` : null, dm ? `rusak ${dm}` : null].filter(Boolean).join(' · '), ...by(d) });
        addLog(note, clampNow(new Date(tDone.getTime() + 60000), 18), { event: 'step', step: 8, label: 'Completed', qty: received,
          note: `Pemenuhan ${received}/${ordered} (${((received / ordered) * 100).toFixed(1)}%)${note.penalty ? ` · denda driver Rp${note.penalty.toLocaleString('id-ID')}` : ''}`, ...by(d) });
        for (const it of note._items) { it.status = note._late ? 'Delayed' : 'Delivered'; it.receivedBy = stop.receivedBy; }
        if (note._late) for (const it of note._items) it.notes = `${reason} · tiba terlambat ${note._late} hari`;
      } else if (overdue && note.trackingStep >= 5 && tCancel <= NOW) { // hari ke-10 belum tiba → batal otomatis, truk balik
        stop.status = 'cancelled'; note.autoCancelled = true;
        for (const it of note._items) { it.status = 'Cancelled'; it.qtyReceived = 0; it.notes = `Batal otomatis: lewat ${CANCEL_AFTER_DAYS} hari belum tiba · ${reason}`; }
        addLog(note, tCancel, { event: 'cancel', step: 5, label: 'Auto-cancelled — Returning',
          note: `Lewat ${CANCEL_AFTER_DAYS} hari sejak berangkat (${note.departDate}) dan belum sampai · ${warehouse.name} batal · ${totalQty} karton dibawa balik ke pabrik`, ...sys });
        if (tReturn <= NOW) {
          note.status = 'Cancelled'; note.completedAt = tReturn;
          addLog(note, tReturn, { event: 'step', step: 5, label: 'Returned to factory', note: 'Barang kembali ke pabrik', ...by(d) });
        } else note.status = 'Returning';
      } else if (late && note.trackingStep >= 5 && tLate <= NOW) { // masih di jalan & sudah lewat ETA
        note.status = 'Delayed'; note.notes = reason;
        for (const it of note._items) { it.status = 'Delayed'; it.notes = `${reason} · belum tiba`; }
      }
      continue;
    }

    // Sell Out
    const day = note._day;
    const totalQty = note._items.reduce((a, x) => a + x.qtyOrder, 0);
    // SJ hari ini dihitung mundur dari jam sekarang, supaya selalu ada yang selesai & yang sedang di jalan
    const base = note._anchor || atHour(day, 6, 30);
    const after = (h) => new Date(base.getTime() + h * H);
    const t = { accept: base, load: after(0.75), verify: after(1.25), otw: after(1.5) };
    const stopTimes = note._stops.map((s, i) => ({ arrive: after(3.5 + i * 2.5), done: after(4.25 + i * 2.5) }));
    const lastDone = stopTimes[stopTimes.length - 1].done;
    const d = note._waiting ? drivers[note.id % drivers.length] : takeDriver(t.accept, lastDone <= NOW ? lastDone : new Date(NOW.getTime() + 30 * 86400000));
    note.driverId = d.id; note.vehiclePlate = plateOf[d.id];
    addLog(note, clampNow(after(-0.5), 60), { event: 'step', step: 1, label: 'SJ Created', qty: totalQty,
      note: `${note._items.length} SKU · ${note._stops.length} tujuan · driver ${d.username} · ${note.vehiclePlate}`, ...adm });
    if (note._waiting) continue; // menunggu diterima driver
    const steps = [[2, t.accept, 'Accepted by Driver', `${note._items.length} SKU diperiksa & diterima`, totalQty],
      [3, t.load, 'Loaded', 'Semua SKU sesuai SJ', totalQty], [4, t.verify, 'SJ Verified', 'Diverifikasi bersama Kepala Gudang', null],
      [5, t.otw, 'On The Way', null, null]];
    for (const [st, at, label, txt, qty] of steps) {
      if (at > NOW) break;
      note.trackingStep = st;
      if (st === 3) for (const it of note._items) it.qtyLoaded = it.qtyOrder;
      if (st === 5 && note._today) { // stok keluar FEFO saat berangkat
        const fefo = [];
        for (const it of note._items) {
          const s = state.get(it.productId);
          const used = takeFEFO(s, it.qtyOrder);
          it.qtyLoaded = used.reduce((a, u) => a + u.qty, 0);
          it.stockApplied = true; it.stockBatches = JSON.stringify(used);
          for (const u of used) moves.push({ productId: it.productId, at, type: 'out', qty: u.qty, source: 'outbound', expiredDate: u.expiredDate,
            reference: note.sjNo, leadtimeId: it.id, deliveryNoteId: note.id, note: `Sell Out via ${note.sjNo}`, username: d.username });
          fefo.push(`${productOf.get(it.productId).name}: ${used.map((u) => `${u.qty} exp ${u.expiredDate}`).join(', ')}`);
        }
        note.stockApplied = true;
        addLog(note, at, { event: 'step', step: 5, label, note: `Stok keluar FEFO — ${fefo.join(' | ')}`, ...by(d) });
        continue;
      }
      addLog(note, at, { event: 'step', step: st, label, note: txt, qty, ...by(d) });
    }
    if (note.trackingStep < 5) continue;
    note._stops.forEach((stop, i) => {
      const tm = stopTimes[i];
      if (note.trackingStep < 5 || tm.arrive > NOW) return;
      stop.status = 'arrived'; stop.arrivedAt = tm.arrive; note.trackingStep = 6;
      addLog(note, tm.arrive, { event: 'step', step: 6, stopId: stop.id, label: `Arrived (Check In) — ${stop._dest.name}`, ...gpsNear(stop._dest.name), accuracy: between(8, 25), ...by(d) });
      if (tm.done > NOW) return;
      const its = note._items.filter((x) => x.stopId === stop.id);
      let sh = 0; let dm = 0;
      for (const it of its) {
        it.qtyShort = rand() < 0.08 ? 1 : 0;
        it.qtyDamaged = rand() < 0.08 && it.qtyLoaded - it.qtyShort > 1 ? 1 : 0;
        it.qtyReceived = it.qtyLoaded - it.qtyShort - it.qtyDamaged;
        it.status = 'Delivered'; it.receivedBy = stop._dest.pic;
        sh += it.qtyShort; dm += it.qtyDamaged;
        // Service Level: yang tidak diterima customer = lose sales
        if (it._plan) {
          if (note._today) { it._plan.total += it.qtyOrder; it._plan.shipped += it.qtyReceived; }
          else it._plan.shipped -= it.qtyShort + it.qtyDamaged;
        }
      }
      stop.status = 'done'; stop.doneAt = tm.done; stop.receivedBy = stop._dest.pic;
      note.trackingStep = i < note._stops.length - 1 ? 5 : 7;
      addLog(note, tm.done, { event: 'step', step: 7, stopId: stop.id, label: `Unloading & Inspection — ${stop._dest.name}`,
        qty: its.reduce((a, x) => a + x.qtyReceived, 0),
        note: [`Diterima oleh ${stop.receivedBy}`, sh ? `kurang ${sh}` : null, dm ? `rusak ${dm}` : null, sh || dm ? pick(['karton penyok', 'segel kardus rusak', 'kurang saat dihitung bersama']) : null].filter(Boolean).join(' · '), ...by(d) });
    });
    if (note._stops.every((s) => s.status === 'done')) {
      const { ordered, received } = finishNote(note, lastDone);
      addLog(note, new Date(lastDone.getTime() + 60000), { event: 'step', step: 8, label: 'Completed', qty: received,
        note: `Pemenuhan ${received}/${ordered} (${((received / ordered) * 100).toFixed(1)}%)${note.penalty ? ` · denda driver Rp${note.penalty.toLocaleString('id-ID')}` : ''}`, ...by(d) });
    }
  }
  // Samakan item dengan SJ-nya, lalu simpan
  const userIdByName = Object.fromEntries(drivers.map((x) => [x.username, x.id]));
  const keepNotes = notes.filter((n) => !n._drop);

  // ── Aturan: 1 driver hanya memegang 1 SJ aktif (belum selesai), termasuk yang belum diterima ──
  // SJ yang sudah jalan (step ≥ 2) dipertahankan. SJ step 1 yang berangkat HARI INI diberi driver yang masih kosong;
  // SJ untuk besok dst., atau kalau semua driver sudah pegang SJ, dibiarkan "Needs a driver".
  {
    const isActive = (n) => n.status === 'On Process' || n.status === 'Delayed' || n.status === 'Returning';
    const holder = new Set();
    for (const n of keepNotes.filter((x) => isActive(x) && x.driverId && x.trackingStep >= 2)) holder.add(n.driverId);
    const waitingNotes = keepNotes.filter((x) => isActive(x) && x.trackingStep === 1)
      .sort((a, b) => Number(!!b._waiting) - Number(!!a._waiting) || String(a.departDate).localeCompare(String(b.departDate)) || a.id - b.id);
    const todayIso = iso(NOW);
    for (const n of waitingNotes) {
      const old = drivers.find((x) => x.id === n.driverId);
      // Driver baru dipilih admin di hari keberangkatan → SJ untuk besok dst. masih "Needs a driver"
      const departsToday = n._waiting || String(n.departDate) <= todayIso;
      const d = !departsToday ? null : old && !holder.has(old.id) ? old : drivers.find((x) => !holder.has(x.id));
      const logs = sjLogs.filter((l) => l.deliveryNoteId === n.id);
      if (d) {
        holder.add(d.id);
        if (old && old.id === d.id) continue;
        const plate = plateOf[d.id];
        for (const l of logs) {
          if (old && l.note) l.note = l.note.replace(`${old.username} · ${n.vehiclePlate}`, `${d.username} · ${plate}`);
        }
        n.driverId = d.id; n.vehiclePlate = plate;
      } else {
        // tidak ada driver kosong → hapus jejak pemilihan driver
        for (const l of logs) {
          if (l.label === 'Driver Assigned') l._remove = true;
          else if (old && l.note) l.note = l.note.replace(` · driver ${old.username} · ${n.vehiclePlate}`, '');
        }
        n.driverId = null; n.vehiclePlate = null;
      }
    }
    for (let i = sjLogs.length - 1; i >= 0; i--) if (sjLogs[i]._remove) sjLogs.splice(i, 1);
  }

  // ── TRUCKS: tiap SJ yang punya driver diberi truk sesuai muatannya ──
  // Sell In → Wingbox / Fuso, Sell Out → CDD / CDE / Blind Van. Dipilih truk terkecil yang muat & sedang kosong,
  // jadi 1 truk tidak dipakai 2 SJ di waktu yang sama (SJ aktif menahan truknya sampai selesai).
  const FLEET = [
    ['AD 1801 BA', 'Wingbox'], ['AD 1802 BA', 'Wingbox'], ['AD 1803 BA', 'Wingbox'], ['AD 1804 BA', 'Wingbox'],
    ['AD 1851 BB', 'Fuso'], ['AD 1852 BB', 'Fuso'], ['AD 1853 BB', 'Fuso'],
    ['AD 8123 KA', 'CDD'], ['AD 8456 KB', 'CDD'], ['AD 8789 KC', 'CDE'], ['AD 9012 KD', 'CDE'], ['AD 9345 KE', 'Blind Van'],
  ].map(([plate, type], i) => ({ id: i + 1, plate, type, capacity: VEHICLE_TYPES[type].capacity, _use: VEHICLE_TYPES[type].use, _free: 0 }));
  {
    const loadOf = (n) => n._items.reduce((a, x) => a + x.qtyOrder, 0);
    const startOf2 = (n) => new Date(`${n.departDate}T00:00:00`).getTime();
    const endOf = (n) => (n.completedAt ? new Date(n.completedAt).getTime()
      : n.status === 'Cancelled' ? startOf2(n) + 86400000 : Infinity); // aktif → truk tertahan
    for (const n of keepNotes.filter((x) => x.driverId).sort((a, b) => startOf2(a) - startOf2(b) || a.id - b.id)) {
      const load = loadOf(n);
      const use = n.direction === 'inbound' ? 'Sell In' : 'Sell Out';
      const fits = FLEET.filter((v) => v._use === use && v.capacity >= load).sort((a, b) => a.capacity - b.capacity);
      const pool = fits.length ? fits : FLEET.filter((v) => v._use === use).sort((a, b) => b.capacity - a.capacity);
      const start = startOf2(n);
      const v = pool.find((x) => x._free <= start) || [...pool].filter((x) => x._free !== Infinity).sort((a, b) => a._free - b._free)[0] || pool[0];
      v._free = Math.max(v._free, endOf(n));
      const old = n.vehiclePlate;
      n.vehicleId = v.id; n.vehiclePlate = v.plate;
      if (old && old !== v.plate) {
        for (const l of sjLogs) if (l.deliveryNoteId === n.id && l.note) l.note = l.note.split(old).join(`${v.type} ${v.plate}`);
      }
    }
  }
  await Vehicle.bulkCreate(FLEET.map(({ id, plate, type, capacity }) => ({ id, plate, type, capacity })));

  for (const note of keepNotes) {
    for (const it of note._items) {
      Object.assign(it, { trackingStep: note.trackingStep, driverId: note.driverId || null });
      if (it.status === 'On Process' && note.status === 'Delayed') it.status = 'Delayed';
      if (note.status === 'Cancelled') it.status = 'Cancelled';
    }
  }
  for (const mv of moves) {
    if (mv._note && mv.username === '(driver)') mv.username = drivers.find((x) => x.id === mv._note.driverId)?.username || 'system';
  }
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));
  await LeadtimeDelivery.bulkCreate(ltRows.filter((r) => keepNotes.some((n) => n.id === r.deliveryNoteId) || !r.deliveryNoteId).map(clean));
  await DeliveryNote.bulkCreate(keepNotes.map(clean));
  await DeliveryStop.bulkCreate(keepNotes.flatMap((n) => n._stops.filter((s) => n._items.some((it) => it.stopId === s.id))).map(clean));
  // Foto bukti contoh di timeline SJ — diambil dari backend/seed-photos/<jenis>/ (lihat seed-photos.js)
  // muat → truk dimuat · verifikasi → SJ bercap · check in → toko (70%) · bongkar → barang + SJ (+ karton rusak kalau ada)
  // alasan telat (60%) & force majeure → macet / banjir · barang balik → retur
  const { photos: PHOTO, found: photoKinds } = preparePhotos();
  let photoCount = 0;
  {
    let ps = 20241210; // acak terpisah supaya data lain hasil seed tidak berubah
    const prand = () => { ps = (ps * 1103515245 + 12345) % 2147483648; return ps / 2147483648; };
    const ph = (kind) => (PHOTO[kind].length ? PHOTO[kind][Math.floor(prand() * PHOTO[kind].length)] : null); // folder kosong → tanpa foto
    // jenis foto dari isi alasan: banjir → flood · ban bocor / mogok → flat-tire · selain itu → traffic
    const weather = (t) => (/banjir|longsor|bencana|hujan|genang/i.test(t || '') ? 'flood' : /ban |bocor|mogok/i.test(t || '') ? 'flat-tire' : 'traffic');
    for (const l of sjLogs) {
      let list = [];
      if (l.event === 'step') {
        if (l.step === 3) list = [ph('loaded')];
        else if (l.step === 4) list = [ph('sj')];
        else if (l.step === 6) list = prand() < 0.7 ? [ph('arrived')] : [];
        else if (l.step === 7) list = [ph('received'), ph('sj'), ...(/rusak/.test(l.note || '') ? [ph('damaged')] : [])];
        else if (/^Returned/.test(l.label || '')) list = [ph('returned')];
      } else if (l.event === 'lateReason') list = prand() < 0.6 ? [ph(weather(l.note))] : [];
      else if (l.event === 'fm' && /Requested/.test(l.label || '')) list = [ph(weather(l.note))];
      else if (l.event === 'issue') list = [ph(/rusak|penyok/i.test(l.note || '') ? 'damaged' : weather(l.note))];
      list = list.filter(Boolean);
      if (list.length) { l.photos = JSON.stringify(list); photoCount += list.length; }
    }
  }
  await DeliveryLog.bulkCreate(sjLogs.filter((l) => keepNotes.some((n) => n.id === l.deliveryNoteId)));

  // Live Map: jejak GPS truk yang sedang di jalan — HP driver mengirim lokasi tiap POSITION_EVERY_MIN menit.
  // Truk bergerak garis lurus asal → tujuan (Sell In ±45 km/jam, dalam kota ±22 km/jam), berhenti sebelum sampai.
  // Delayed tertahan di tengah jalan · force majeure demo: HP mati 3 jam lalu (lokasi terakhir, bukan live)
  const positions = [];
  {
    const at = (id) => COORD[locs.find((x) => x.id === id)?.name];
    const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 110);
    const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const H_MS = 3600000;
    for (const n of keepNotes) {
      const moving = n.status === 'Returning' || ((n.status === 'On Process' || n.status === 'Delayed') && n.trackingStep === 5);
      if (!moving) continue;
      const logs = sjLogs.filter((l) => l.deliveryNoteId === n.id).sort((a, b) => a.createdAt - b.createdAt);
      let from, to, t0, cap;
      if (n.status === 'Returning') {
        const lost = n._stops.find((st) => st.status === 'cancelled') || n._stops[0];
        from = lerp(at(n.originId), at(lost.destinationId), 0.6); to = at(n.originId); cap = 0.9;
        t0 = [...logs].reverse().find((l) => l.event === 'cancel')?.createdAt;
      } else {
        const done = n._stops.filter((st) => st.status === 'done');
        const next = n._stops.find((st) => st.status === 'pending');
        if (!next) continue;
        from = done.length ? at(done[done.length - 1].destinationId) : at(n.originId); to = at(next.destinationId);
        cap = n.status === 'Delayed' ? 0.7 : 0.92;
        t0 = [...logs].reverse().find((l) => l.event === 'step')?.createdAt;
      }
      if (!from || !to) continue;
      t0 = t0 || new Date(REAL_NOW.getTime() - 2 * H_MS);
      const dist = Math.max(1, km(from, to));
      const speed = dist > 60 ? 45 : 22;
      const end = new Date(REAL_NOW.getTime() - (n.fmStatus === 'requested' ? 3 * H_MS : between(1, POSITION_EVERY_MIN - 1) * 60000));
      const start = Math.max(t0.getTime(), end.getTime() - 12 * H_MS);
      for (let t = start; t <= end.getTime(); t += POSITION_EVERY_MIN * 60000) {
        const f = Math.min(cap, (speed * (t - t0.getTime())) / H_MS / dist);
        const [la, lo] = lerp(from, to, f);
        const wig = Math.sin(f * Math.PI * 5) * 0.004;
        positions.push({ deliveryNoteId: n.id, latitude: +(la + wig + (rand() - 0.5) * 0.001).toFixed(6), longitude: +(lo - wig + (rand() - 0.5) * 0.001).toFixed(6), accuracy: between(8, 30), recordedAt: new Date(t) });
      }
    }
    await TruckPosition.bulkCreate(positions);
  }
  const inNotes = keepNotes.filter((n) => n.direction === 'inbound');
  const cnt = (list) => list.reduce((c, x) => ({ ...c, [x.status]: (c[x.status] || 0) + 1 }), {});
  const avgSku = (ltRows.filter((r) => r.direction === 'inbound').length / inNotes.length).toFixed(1);
  console.log(`[4/6] Surat Jalan Sell In: ${inNotes.length} truk (rata-rata ${avgSku} SKU/truk) — ` + Object.entries(cnt(inNotes)).map(([k, v]) => `${k} ${v}`).join(', '));
  {
    const used = keepNotes.filter((n) => n.vehicleId);
    const fill = used.reduce((a, n) => a + Math.min(1, n._items.reduce((x, it) => x + it.qtyOrder, 0) / FLEET[n.vehicleId - 1].capacity), 0) / (used.length || 1);
    console.log(`      Trucks: ${FLEET.length} truk (${FLEET.map((v) => v.type).filter((t, i, a) => a.indexOf(t) === i).join(', ')}) · ${used.length} SJ memakai truk · rata-rata terisi ${(fill * 100).toFixed(0)}% · Live Map: ${positions.length} titik GPS`);
  console.log(photoKinds.length
    ? `      Foto bukti: ${photoCount} foto di timeline SJ (dari seed-photos/: ${photoKinds.join(', ')})`
    : '      Foto bukti: belum ada — folder backend/seed-photos/ (loaded, sj, arrived, received, damaged, traffic, flood, flat-tire, returned) sudah dibuat, isi foto lalu seed ulang');
  }
  console.log(`      Sell Out ber-SJ: ${keepNotes.length - inNotes.length} · ${locs.length} lokasi · ${drivers.length} driver · item Leadtime Sell In ${ltRows.filter((r) => r.direction === 'inbound').length}`);
  void userIdByName;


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
      reference: mv.reference || null, leadtimeId: mv.leadtimeId || null, deliveryNoteId: mv.deliveryNoteId || null, note: mv.note || null,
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