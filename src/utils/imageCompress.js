/**
 * imageCompress.js
 * Kecilkan foto dari kamera HP sebelum dikirim (foto asli bisa 3–8 MB).
 * Sisi terpanjang maks 1280 px, JPEG kualitas 0.75 → biasanya 100–300 KB.
 */
export const compressImage = (file, maxSide = 1280, quality = 0.75) =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("File harus berupa foto"));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Foto tidak bisa dibaca"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Foto tidak bisa dibaca"));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

// Ambil lokasi GPS HP (butuh izin lokasi). Tidak pernah gagal: kalau tidak bisa → null.
// Catatan: browser hanya mengizinkan GPS di https:// atau http://localhost.
export const getGps = (timeout = 8000) =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    );
  });
