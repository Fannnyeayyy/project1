/**
 * seed-photos.js — foto bukti contoh untuk data seed (dipanggil dari seed.js).
 *
 * Taruh foto (.jpg / .jpeg / .png / .webp) di backend/seed-photos/<jenis>/ — nama file bebas, boleh lebih dari satu
 * (seed memilih acak). Folder yang kosong = tahap itu tidak diberi foto.
 *
 *   loaded   : truk sudah dimuat karton             → tahap 3 Loaded
 *   sj       : surat jalan ditandatangani / dicap   → tahap 4 SJ Verified & tahap 7 (bersama foto received)
 *   arrived  : truk tiba di toko / gudang           → tahap 6 Check In (70% SJ)
 *   received : barang diturunkan & dicek            → tahap 7 Unloading & Inspection
 *   damaged  : karton penyok / rusak                → tahap 7 kalau ada barang rusak
 *   traffic  : macet / antre                        → alasan telat (60%)
 *   flood    : banjir / jalan tertutup              → alasan telat & force majeure karena cuaca / bencana
 *   flat-tire: ban truk bocor / truk mogok          → alasan telat "Ban truk bocor" / "Truk mogok"
 *   returned : barang dibawa balik ke gudang/pabrik → SJ batal otomatis (Returning → Returned)
 *
 * Folder seed-photos/ dan 8 subfolder jenisnya dibuat otomatis saat seed kalau belum ada (tinggal diisi foto).
 * Saat seed: foto disalin ke backend/uploads/seed/ lalu dicatat di timeline SJ (folder uploads tidak ikut ke GitHub,
 * folder seed-photos ikut). Seed ulang = uploads/seed dibuat ulang.
 */
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'uploads', 'seed');
const SRC_DIR = path.join(__dirname, '..', 'seed-photos');
const KINDS = ['loaded', 'sj', 'arrived', 'received', 'damaged', 'traffic', 'flood', 'flat-tire', 'returned'];

// → { photos: { loaded: ['seed/loaded-1.jpg', ...], sj: [], ... }, found: ['loaded', ...] }
function preparePhotos() {
  for (const kind of KINDS) fs.mkdirSync(path.join(SRC_DIR, kind), { recursive: true }); // bikin folder kalau belum ada
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const photos = {};
  for (const kind of KINDS) {
    const dir = path.join(SRC_DIR, kind);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort() : [];
    photos[kind] = files.map((f, i) => {
      const name = `${kind}-${i + 1}${path.extname(f).toLowerCase()}`;
      fs.copyFileSync(path.join(dir, f), path.join(OUT_DIR, name));
      return `seed/${name}`;
    });
  }
  return { photos, found: KINDS.filter((k) => photos[k].length) };
}

module.exports = { preparePhotos, KINDS };