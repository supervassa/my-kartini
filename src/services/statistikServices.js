import { supabase, unwrap } from "../lib/db/index.js";

// Jumlah warga belajar aktif per paket, untuk ditampilkan di landing page (boleh dilihat anonim).
// Fungsi di database hanya mengembalikan angka agregat, tanpa data pribadi.
// Hasil: { "Paket A": 5, "Paket B": 31, "Paket C": 74 }
export async function getJumlahWbAktifPerPaket() {
  const rows = unwrap(await supabase.rpc("jumlah_wb_aktif_per_paket"));
  return Object.fromEntries(rows.map((r) => [r.paket, Number(r.jumlah)]));
}
