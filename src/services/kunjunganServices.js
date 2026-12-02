import { supabase, unwrap } from "../lib/db/index.js";

// Penanda di sessionStorage: tab ini sudah dihitung. Reload tidak menambah hitungan lagi.
const KEY_TERCATAT = "pkbm-kunjungan-tercatat";

const sudahTercatatDiSesi = () => {
  try {
    return sessionStorage.getItem(KEY_TERCATAT) === "1";
  } catch {
    return false; // storage diblokir: andalkan cache memori di bawah
  }
};

const tandaiTercatat = () => {
  try {
    sessionStorage.setItem(KEY_TERCATAT, "1");
  } catch {
    /* storage diblokir, abaikan */
  }
};

const toStatistik = (rows) => {
  const row = rows?.[0] ?? {};
  return { total: Number(row.total) || 0, hariIni: Number(row.hari_ini) || 0 };
};

// Satu permintaan per muat halaman (dibagi ke semua komponen yang membutuhkan).
let cache = null;

// Mencatat satu kunjungan per sesi tab, lalu mengembalikan total dan jumlah hari ini.
// Hasil: { total: 1234, hariIni: 12 }
export function ambilStatistikKunjungan() {
  if (!cache) {
    const catat = !sudahTercatatDiSesi();
    const fn = catat ? "catat_kunjungan" : "statistik_kunjungan";
    cache = Promise.resolve(supabase.rpc(fn))
      .then((res) => {
        const hasil = toStatistik(unwrap(res));
        if (catat) tandaiTercatat();
        return hasil;
      })
      .catch((err) => {
        cache = null; // coba lagi di pemanggilan berikutnya
        throw err;
      });
  }
  return cache;
}
