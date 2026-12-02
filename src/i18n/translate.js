import en from "./en";

// Kunci terjemahan = teks Indonesia persis seperti yang tampil di layar.
// Bahasa Indonesia tidak perlu kamus: teks asli langsung dipakai.
// Kalau kunci belum ada di kamus EN, teks Indonesia yang tampil (tidak pernah kosong).
// Placeholder berbentuk {nama}, diisi dari objek vars.
export const createT = (lang) => (text, vars) => {
  let out = lang === "en" && en[text] !== undefined ? en[text] : text;
  if (vars) {
    out = out.replace(/\{(\w+)\}/g, (match, key) =>
      vars[key] !== undefined ? vars[key] : match,
    );
  }
  return out;
};
