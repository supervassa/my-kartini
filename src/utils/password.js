// Aturan password untuk ganti dan reset password (WB, pengajar, reset dari login).
// Sama dengan supabase/functions/_shared/password.ts. Ubah keduanya bersamaan.

export const MIN_PASSWORD = 8;

export const ATURAN_PASSWORD = [
  {
    id: "panjang",
    label: `Minimal ${MIN_PASSWORD} karakter`,
    cek: (p) => p.length >= MIN_PASSWORD,
  },
  {
    id: "kecil",
    label: "Huruf kecil (a-z)",
    cek: (p) => /[a-z]/.test(p),
  },
  {
    id: "besar",
    label: "Huruf besar (A-Z)",
    cek: (p) => /[A-Z]/.test(p),
  },
  {
    id: "angka",
    label: "Angka (0-9)",
    cek: (p) => /[0-9]/.test(p),
  },
];

export const passwordMemenuhi = (password) =>
  ATURAN_PASSWORD.every((aturan) => aturan.cek(password || ""));
