// Field biodata yang wajib diisi WB sebelum memakai aplikasi. Kalau salah satu kosong,
// popup "Lengkapi profil" tampil setelah login. sekolahAsal opsional, tidak ada di daftar ini.
export const FIELD_PROFIL_WAJIB = [
  "emailKontak",
  "noHp",
  "jenisKelamin",
  "agama",
  "tempatLahir",
  "tanggalLahir",
  "alamat",
  "namaAyah",
  "namaIbu",
];

export const profilWbLengkap = (data) =>
  FIELD_PROFIL_WAJIB.every((kunci) => String(data?.[kunci] ?? "").trim() !== "");
