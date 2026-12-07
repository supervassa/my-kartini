// Tur aplikasi untuk Warga Belajar dan Pengajar. Penanda "sudah lihat" disimpan per akun
// di browser. Kalau storage diblokir, tur akan muncul lagi, dan itu tidak merusak apa pun.
const VERSI_TUR = "v1";

export const kunciTour = (peran, uid) =>
  `pkbm-tour-${VERSI_TUR}-${peran}-${uid || "tamu"}`;

export const sudahTour = (kunci) => {
  try {
    return localStorage.getItem(kunci) === "1";
  } catch {
    return false;
  }
};

export const tandaiTour = (kunci) => {
  try {
    localStorage.setItem(kunci, "1");
  } catch {
    /* storage diblokir, abaikan */
  }
};

// Id sorotan untuk item menu, dari path route: "/wb/jadwal" -> "nav-wb-jadwal".
export const idMenu = (path) => `nav${path.replaceAll("/", "-")}`;
