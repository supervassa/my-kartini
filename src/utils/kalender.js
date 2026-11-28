// Helper kalender jadwal, dipakai halaman Jadwal WB dan Jadwal Pengajar.

// Indeks sesuai Date.getDay(): Minggu = 0.
export const HARI_BY_INDEX = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

export const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const HURUF_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();
