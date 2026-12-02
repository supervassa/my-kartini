// Data profil lembaga: pimpinan, struktur organisasi, dan pengurus PKBM KARTINI.
// Sumber nama dan jabatan: Akta Pendirian Nomor 01 tanggal 08-01-2025 (Notaris Jember).
// Hanya nama dan jabatan yang dicantumkan di sini. Data pribadi lain (NIK, alamat, tanggal lahir)
// dari akta tidak boleh masuk ke situs.
//
// Array kosong = bagian itu menampilkan keterangan "sedang disiapkan".
//
// PIMPINAN          : { nama, jabatan, foto? }  foto = URL gambar (opsional)
// STRUKTUR          : { jabatan, nama }         urut dari atas ke bawah
// PENANGGUNG_JAWAB, KETUA, SEKRETARIS, BENDAHARA, PENGAWAS, ADMIN : { nama, jabatan? }
//
// Pengajar tidak diisi di sini; daftarnya diambil otomatis dari sistem.

export const PIMPINAN = [
  { nama: "Sirat Adi Purnomo", jabatan: "Pengasuh / Penanggung Jawab" },
  { nama: "Farhan Hasbi Aprida", jabatan: "Ketua" },
];

export const STRUKTUR = [
  { jabatan: "Pengasuh / Penanggung Jawab", nama: "Sirat Adi Purnomo" },
  { jabatan: "Ketua", nama: "Farhan Hasbi Aprida" },
  { jabatan: "Sekretaris", nama: "Juris Vassa Ivandro" },
  { jabatan: "Bendahara", nama: "Muhammad Syarifuddin" },
  { jabatan: "Pengawas", nama: "Fathor Rohman" },
];

export const PENANGGUNG_JAWAB = [
  { nama: "Sirat Adi Purnomo", jabatan: "Pengasuh / Penanggung Jawab" },
];

export const KETUA = [{ nama: "Farhan Hasbi Aprida", jabatan: "Ketua" }];

export const SEKRETARIS = [{ nama: "Juris Vassa Ivandro", jabatan: "Sekretaris" }];

export const BENDAHARA = [{ nama: "Muhammad Syarifuddin", jabatan: "Bendahara" }];

export const PENGAWAS = [{ nama: "Fathor Rohman", jabatan: "Pengawas" }];

// Admin yang ditambahkan langsung di sini. Admin yang aktif di sistem juga ikut tampil,
// dan nama yang sama hanya ditampilkan sekali.
export const ADMIN = [
  { nama: "Erlin Fitrianingsih" },
  { nama: "Wahidatul Hasanah" },
];
