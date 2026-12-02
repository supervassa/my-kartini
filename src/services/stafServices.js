import { supabase, unwrap } from "../lib/db/index.js";

// Daftar admin dan pengajar aktif untuk halaman Sumber Daya Manusia (boleh dilihat anonim).
// Fungsi di database hanya mengembalikan nama, peran, dan mata pelajaran.
export async function getDaftarStafPublik() {
  const rows = unwrap(await supabase.rpc("daftar_staf_publik"));

  // Satu nama per peran. Data lama kadang punya akun ganda untuk orang yang sama;
  // akun ganda digabung dan mata pelajarannya disatukan.
  const unik = new Map();
  for (const r of rows) {
    const kunci = `${r.role}|${r.nama}`;
    const mapel = r.mapel ?? [];
    const ada = unik.get(kunci);
    if (ada) {
      ada.mapel = [...new Set([...ada.mapel, ...mapel])].sort();
    } else {
      unik.set(kunci, {
        nama: r.nama,
        role: r.role,
        mapel: [...new Set(mapel)].sort(),
      });
    }
  }
  return [...unik.values()];
}
