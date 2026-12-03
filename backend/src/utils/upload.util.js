/**
 * upload.util.js
 * Simpan foto dari aplikasi driver (bukti barang sampai, ban bocor, barang rusak, dll).
 * Foto dikirim sebagai data URL base64 (sudah dikompres di HP), disimpan ke folder backend/uploads/tracking/
 * dengan nama acak, lalu bisa dibuka lewat http://localhost:3000/uploads/tracking/<nama>.jpg
 * Tanpa library tambahan (tidak perlu install multer).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');
const TRACKING_DIR = path.join(UPLOAD_ROOT, 'tracking');
const MAX_PHOTOS = 3;
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB per foto (setelah dikompres biasanya 100–400 KB)
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Cek dulu (tanpa menyimpan) supaya kalau ada yang salah, tidak ada file yang terlanjur tersimpan
const checkPhotos = (photos) => {
  if (photos === undefined || photos === null) return null;
  if (!Array.isArray(photos)) return 'Format foto tidak valid';
  if (photos.length > MAX_PHOTOS) return `Maksimal ${MAX_PHOTOS} foto`;
  for (const p of photos) {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(p));
    if (!m) return 'File harus berupa foto (JPG / PNG / WEBP)';
    if (Buffer.byteLength(m[2], 'base64') > MAX_BYTES) return 'Ukuran foto maksimal 3 MB';
  }
  return null;
};

// Simpan → kembalikan daftar path relatif, mis. ["tracking/3f2a...jpg"]
const savePhotos = (photos = []) => {
  if (!photos || !photos.length) return [];
  fs.mkdirSync(TRACKING_DIR, { recursive: true });
  return photos.map((p) => {
    const [, mime, b64] = /^data:(image\/[a-z]+);base64,(.+)$/.exec(p);
    const name = `${crypto.randomUUID()}.${EXT[mime]}`;
    fs.writeFileSync(path.join(TRACKING_DIR, name), Buffer.from(b64, 'base64'));
    return `tracking/${name}`;
  });
};

module.exports = { UPLOAD_ROOT, MAX_PHOTOS, checkPhotos, savePhotos };
