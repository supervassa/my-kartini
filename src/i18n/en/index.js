// Kamus Inggris digabung dari beberapa berkas per area. Setiap berkas memegang
// pasangan { "Teks Indonesia": "English text" }. Teks yang belum ada di sini tampil Indonesia.
import shared from "./shared";
import landing from "./landing";
import profil from "./profil";
import halaman from "./halaman";

export default {
  ...shared,
  ...landing,
  ...profil,
  ...halaman,
};
