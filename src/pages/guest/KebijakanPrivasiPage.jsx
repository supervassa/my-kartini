import PageShell from "../../components/guest/PageShell";
import { CONTACT_INFO } from "../../config/contactInfo";
import useI18n from "../../i18n/useI18n";

// Tanggal ini diperbarui setiap kali isi kebijakan direvisi.
// CATATAN: teks ini disusun dari fitur sistem yang ada. Perlu ditinjau pimpinan PKBM
// sebelum dianggap berlaku.
const TERAKHIR_DIPERBARUI = "2 Desember 2026";

const BAGIAN = [
  {
    judul: "Pendahuluan",
    paragraf: [
      "Kebijakan Privasi ini menjelaskan bagaimana PKBM KARTINI Jember (“kami”) mengumpulkan, menggunakan, dan melindungi data pribadi pengguna situs dan layanan digital kami. Pengguna meliputi calon warga belajar, warga belajar, pengajar, dan admin.",
    ],
  },
  {
    judul: "Data yang Kami Kumpulkan",
    paragraf: [
      "Kami hanya mengumpulkan data yang diperlukan untuk menjalankan layanan pendidikan. Jenisnya antara lain:",
    ],
    daftar: [
      "Data pendaftaran calon warga belajar: nama, NIK, NISN/NIS (jika ada), tempat dan tanggal lahir, jenis kelamin, agama, alamat, sekolah asal, nama orang tua atau wali, nomor HP, dan email.",
      "Foto profil dan bukti pembayaran pendaftaran yang Anda unggah.",
      "Data akun: nomor induk, nama pengguna, dan kata sandi.",
      "Data kehadiran: status hadir, izin, sakit, atau alpa beserta tanggal dan mata pelajaran. Saat melakukan presensi mandiri, sistem juga mengambil foto dan lokasi perangkat untuk memastikan kehadiran di area PKBM.",
      "Data akademik dan keuangan: jadwal, tugas, serta status tagihan dan pembayaran.",
      "Catatan aktivitas: riwayat masuk dan keluar sistem, serta perubahan data penting, untuk keamanan dan pertanggungjawaban.",
    ],
  },
  {
    judul: "Cara Kami Menggunakan Data",
    daftar: [
      "Memproses pendaftaran, verifikasi berkas, dan aktivasi sebagai warga belajar.",
      "Mengelola akun dan mengatur hak akses sesuai peran.",
      "Mencatat kehadiran, tugas, dan kemajuan belajar.",
      "Mengelola tagihan dan pembayaran.",
      "Mengirim notifikasi layanan melalui aplikasi dan email yang berkaitan dengan layanan pendidikan.",
      "Menyusun statistik internal. Angka yang ditampilkan di situs, misalnya jumlah warga belajar aktif per paket, hanya berupa total tanpa identitas.",
      "Menghitung jumlah pengunjung website. Setiap tab browser dihitung sekali. Yang disimpan hanya total harian; penghitung ini tidak menyimpan alamat IP maupun identitas pengunjung.",
    ],
  },
  {
    judul: "Kata Sandi dan Keamanan Akun",
    paragraf: [
      "Kata sandi akun disimpan oleh sistem autentikasi dalam bentuk yang tidak dapat dibaca langsung. Kata sandi awal yang dibuat sistem untuk warga belajar disimpan terenkripsi agar admin dapat membantu pemulihan akses. Setiap pembukaan kata sandi tersimpan oleh admin dicatat dalam log audit.",
    ],
  },
  {
    judul: "Perlindungan Data",
    daftar: [
      "Komunikasi antara perangkat Anda dan server dilakukan melalui koneksi terenkripsi (HTTPS).",
      "Akses data dibatasi berdasarkan peran. Warga belajar hanya dapat melihat datanya sendiri, dan pengajar hanya melihat data yang berkaitan dengan kelasnya.",
      "Data sensitif seperti kata sandi tersimpan terenkripsi, dan setiap akses ke data tersebut dicatat.",
      "Perubahan data penting dicatat dalam log audit.",
      "Halaman publik hanya menampilkan informasi umum: angka total warga belajar aktif, jumlah pengunjung website, nama admin dan pengajar aktif, serta mata pelajaran pengajar.",
    ],
  },
  {
    judul: "Berbagi Data kepada Pihak Lain",
    paragraf: [
      "Kami tidak menjual, menyewakan, atau menukar data pribadi Anda. Data hanya dibagikan jika:",
    ],
    daftar: [
      "Diperlukan untuk menjalankan layanan, misalnya penyedia database dan autentikasi yang kami gunakan (Supabase).",
      "Diperlukan oleh layanan peta. Halaman Kontak menampilkan peta dari Google Maps, sehingga Google dapat mencatat kunjungan sesuai kebijakannya sendiri.",
      "Diwajibkan oleh hukum atau otoritas yang berwenang.",
      "Anda memberikan persetujuan.",
    ],
  },
  {
    judul: "Cookie dan Penyimpanan di Perangkat",
    paragraf: [
      "Situs ini tidak menggunakan cookie iklan. Browser Anda menyimpan preferensi tema (terang atau gelap), bahasa, dan sesi masuk agar Anda tidak perlu login ulang setiap kali membuka situs. Penanda kunjungan di sesi tab (sessionStorage) mencegah satu tab dihitung berulang saat halaman dimuat ulang, dan hilang saat tab ditutup. Anda dapat menghapus data ini lewat pengaturan browser, tetapi Anda perlu masuk kembali setelahnya.",
    ],
  },
  {
    judul: "Hak Anda atas Data Pribadi",
    paragraf: [
      "Anda berhak meminta salinan data pribadi Anda, meminta perbaikan data yang tidak akurat, serta meminta penghapusan atau pembatasan penggunaan data sesuai ketentuan yang berlaku. Penghapusan dapat ditunda jika data masih diperlukan untuk kewajiban administrasi pendidikan, misalnya catatan kehadiran dan dokumen kelulusan.",
    ],
  },
  {
    judul: "Data Calon Warga Belajar di Bawah Umur",
    paragraf: [
      "Calon warga belajar yang belum berusia 18 tahun mengisi data pendaftaran dengan sepengetahuan orang tua atau wali.",
    ],
  },
  {
    judul: "Perubahan Kebijakan",
    paragraf: [
      "Kebijakan ini dapat diperbarui sewaktu-waktu. Perubahan akan ditampilkan di halaman ini beserta tanggal pembaruan terbaru.",
    ],
  },
  {
    judul: "Kontak",
    paragraf: [
      "Jika ada pertanyaan tentang kebijakan ini atau permintaan terkait data pribadi, hubungi sekretariat PKBM KARTINI melalui halaman Kontak.",
      "Alamat: {alamat}",
    ],
  },
];

const KebijakanPrivasiPage = () => {
  const { t } = useI18n();
  return (
    <PageShell
      title={t("Kebijakan Privasi")}
      eyebrow={t("Dokumen")}
      desc={t("Penjelasan tentang bagaimana PKBM KARTINI mengumpulkan, menggunakan, dan melindungi data pribadi Anda.")}
    >
      <article className="mx-auto max-w-3xl">
        <p className="mb-10 text-sm text-slate-500 dark:text-slate-400">
          {t("Terakhir diperbarui: {tanggal}", { tanggal: t(TERAKHIR_DIPERBARUI) })}
        </p>

        <div className="space-y-10">
          {BAGIAN.map((b, idx) => (
            <section key={b.judul}>
              <h2 className="text-xl font-bold text-[#0b1f3d] dark:text-white">
                {idx + 1}. {t(b.judul)}
              </h2>
              {b.paragraf?.map((p) => (
                <p
                  key={p}
                  className="mt-3 leading-relaxed text-slate-700 dark:text-slate-300"
                >
                  {t(p, { alamat: CONTACT_INFO.addressOneLine })}
                </p>
              ))}
              {b.daftar && (
                <ul className="mt-4 list-disc space-y-2 pl-6 leading-relaxed text-slate-700 marker:text-red-600 dark:text-slate-300 dark:marker:text-red-400">
                  {b.daftar.map((item) => (
                    <li key={item}>{t(item)}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </article>
    </PageShell>
  );
};

export default KebijakanPrivasiPage;
