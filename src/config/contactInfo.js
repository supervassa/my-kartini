// Satu sumber data kontak & lokasi PKBM KARTINI. Diubah di sini akan ikut
// terpakai di Footer, halaman Profil, section Kontak landing page, dan halaman /kontak.
//
// Catatan: alamat di bawah sudah dirapikan dari teks Google Maps yang tergabung.
// Silakan sesuaikan bila perlu. Nomor telepon & email dikosongkan — isi bila sudah ada
// (komponen otomatis menyembunyikannya selama masih kosong).
export const CONTACT_INFO = {
  name: "PKBM KARTINI",
  addressLines: [
    "Jl. KH. Abd. Aziz, Gg. Koramil No. 30",
    "Dusun Sumberketangi, Desa Tempurejo",
    "Kec. Tempurejo, Kabupaten Jember",
    "Jawa Timur 68173",
  ],
  addressOneLine:
    "Jl. KH. Abd. Aziz Gg. Koramil No. 30, Sumberketangi, Tempurejo, Kec. Tempurejo, Kabupaten Jember, Jawa Timur 68173",
  googleMapsUrl: "https://maps.app.goo.gl/UPcdQ7cAnMS3PZBt8",
  mapEmbedSrc:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d11379.728492190401!2d113.68382656484476!3d-8.30490668892386!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd6999e20c94c15%3A0xe74d636373f96caf!2sPKBM%20KARTINI(Paket%20A%2CB%2CC)!5e1!3m2!1sid!2sid!4v1787975858035!5m2!1sid!2sid",
  phone: "",
  email: "",
  // Media sosial. `id` dicocokkan dengan ikon di components/guest/socialIcons.js.
  // Tambah entri baru di sini untuk menampilkan platform lain.
  socials: [
    {
      id: "instagram",
      label: "Instagram",
      handle: "@pkbmkartini",
      url: "https://www.instagram.com/pkbmkartini/",
    },
    {
      id: "facebook",
      label: "Facebook",
      handle: "facebook.com/share/1FpobeHXBu",
      url: "https://www.facebook.com/share/1FpobeHXBu/",
    },
    {
      id: "tiktok",
      label: "TikTok",
      handle: "@pkbmkartini",
      url: "https://www.tiktok.com/@pkbmkartini",
    },
  ],
};
