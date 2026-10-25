/**
 * errorMessage.js
 * Ambil pesan error yang paling jelas dari respons backend.
 * Untuk error validasi ("Validasi gagal"), yang ditampilkan pesan field-nya,
 * misalnya "Password min 6 karakter", bukan sekadar "Validasi gagal".
 */
export const errorMessage = (e, fallback = "Terjadi kesalahan") => {
  const data = e?.response?.data;
  const fieldErrors = data?.errors && Object.values(data.errors).filter(Boolean);
  if (fieldErrors?.length) return fieldErrors.join(", ");
  return data?.message || e?.message || fallback;
};
