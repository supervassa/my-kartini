// Pesan error auth dalam bahasa Indonesia. Dipakai halaman login dan pendaftaran.
// Pengganti pengecekan err.code "auth/..." dari Firebase.

export function messageFromAuthError(err) {
  const msg = String(err?.message || "");
  if (/invalid login credentials/i.test(msg)) {
    return "Email atau password salah.";
  }
  if (/email not confirmed/i.test(msg)) {
    return "Akun belum aktif. Hubungi admin PKBM KARTINI.";
  }
  if (/rate limit|too many requests/i.test(msg)) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  if (/network|failed to fetch/i.test(msg)) {
    return "Koneksi bermasalah. Periksa internet Anda lalu coba lagi.";
  }
  return msg || "Terjadi kesalahan. Coba lagi.";
}

// Kode dari Edge Function (lihat supabase/functions/*). Dipetakan ke pesan yang ramah.
export function messageFromEdgeError(err) {
  if (err?.message && err.code) return err.message;
  return messageFromAuthError(err);
}
