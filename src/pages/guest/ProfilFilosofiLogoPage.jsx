import ProfilLayout from "../../components/guest/ProfilLayout";
import LogoPKBM from "../../assets/logo.png";
import useI18n from "../../i18n/useI18n";

const SUMBER_URL =
  "https://pkbmkartinitempurejo.blogspot.com/2015/09/filosofi-logo-pkbm-kartini-tempurejo.html";

const UNSUR = [
  {
    judul: "Tulisan PKBM KARTINI",
    isi: "Menunjukkan nama lembaga.",
  },
  {
    judul: "Pusat Kegiatan Belajar Masyarakat",
    isi: "Tulisan melengkung yang menunjukkan bahwa lembaga menaungi semua program belajar.",
  },
  {
    judul: "Tempurejo – Jember",
    isi: "Menunjukkan lokasi lembaga.",
  },
  {
    judul: "Lambang padi dan kapas",
    isi: "Cita-cita tercukupinya kebutuhan pangan dan sandang secara merata, sehingga masyarakat hidup bahagia, makmur, dan sejahtera.",
  },
  {
    judul: "Lambang bintang",
    isi: "Keimanan dan ketakwaan kepada Tuhan Yang Maha Esa.",
  },
];

const WARNA = [
  {
    warna: "Hijau",
    kelas: "bg-emerald-500",
    isi: "Di tengah. Program Pendidikan Anak Usia Dini.",
  },
  {
    warna: "Merah",
    kelas: "bg-red-600",
    isi: "Program Pendidikan Dasar.",
  },
  {
    warna: "Biru",
    kelas: "bg-sky-600",
    isi: "Program Pendidikan Menengah.",
  },
  {
    warna: "Kuning",
    kelas: "bg-amber-400",
    isi: "Program Pendidikan Orang Dewasa.",
  },
];

const HAK_CIPTA = [
  { label: "Judul ciptaan", nilai: "Logo PKBM Kartini" },
  { label: "Jenis ciptaan", nilai: "Seni Rupa" },
  { label: "Nomor pencatatan", nilai: "000937129" },
  { label: "Nomor permohonan", nilai: "EC002025096868 (24 Juli 2025)" },
  { label: "Pencipta dan pemegang hak cipta", nilai: "Sirat Adi Purnomo" },
  {
    label: "Pertama kali diumumkan",
    nilai: "8 September 2015, di Kabupaten Jember",
  },
  {
    label: "Jangka waktu perlindungan",
    nilai:
      "Seumur hidup pencipta dan 70 tahun setelah pencipta meninggal dunia, terhitung mulai 1 Januari tahun berikutnya.",
  },
  {
    label: "Dasar hukum",
    nilai: "Undang-Undang Nomor 28 Tahun 2014 tentang Hak Cipta",
  },
];

const ProfilFilosofiLogoPage = () => {
  const { t } = useI18n();

  return (
    <ProfilLayout
      title={t("Filosofi Logo")}
      desc={t(
        "Makna di balik lambang, warna, dan tulisan pada logo PKBM KARTINI.",
      )}
    >
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div className="flex items-center justify-center rounded-2xl bg-white p-10 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <img
            src={LogoPKBM}
            alt="Logo PKBM KARTINI"
            className="h-auto w-full max-w-xs object-contain"
          />
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600 dark:text-red-400">
            {t("Lambang Lembaga")}
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0b1f3d] dark:text-white">
            {t("Setiap unsur punya makna")}
          </h2>
          <p className="mt-4 leading-relaxed text-slate-700 dark:text-slate-300">
            {t(
              "Logo PKBM KARTINI memuat nama lembaga, lokasi, cita-cita, dan pembagian program belajar. Penjelasan di bawah ini mengikuti yang pernah dipublikasikan di blog PKBM KARTINI Tempurejo.",
            )}
          </p>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="mb-6 border-b border-slate-200 pb-3 text-xl font-bold text-[#0b1f3d] dark:border-slate-800 dark:text-white">
          {t("Unsur Logo")}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {UNSUR.map((u, idx) => (
            <li
              key={u.judul}
              className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-50 text-sm font-bold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                {idx + 1}
              </span>
              <h3 className="mt-4 font-bold text-slate-900 dark:text-white">
                {t(u.judul)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {t(u.isi)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-14">
        <h2 className="mb-6 border-b border-slate-200 pb-3 text-xl font-bold text-[#0b1f3d] dark:border-slate-800 dark:text-white">
          {t("Makna Warna")}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WARNA.map((w) => (
            <li
              key={w.warna}
              className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            >
              <span className={`mt-1 h-6 w-6 shrink-0 rounded-full ${w.kelas}`} />
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  {t(w.warna)}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {t(w.isi)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="mb-6 border-b border-slate-200 pb-3 text-xl font-bold text-[#0b1f3d] dark:border-slate-800 dark:text-white">
          {t("Hak Cipta Logo")}
        </h2>
        <p className="mb-6 max-w-3xl leading-relaxed text-slate-700 dark:text-slate-300">
          {t(
            "Logo PKBM KARTINI telah dicatat sebagai ciptaan di Direktorat Jenderal Kekayaan Intelektual, Kementerian Hukum Republik Indonesia. Ringkasan data pencatatannya:",
          )}
        </p>
        <dl className="grid gap-px overflow-hidden rounded-2xl bg-slate-200 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-800 sm:grid-cols-2">
          {HAK_CIPTA.map((h) => (
            <div
              key={h.label}
              className="bg-white p-5 dark:bg-slate-900"
            >
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t(h.label)}
              </dt>
              <dd className="mt-1 text-sm font-semibold leading-relaxed text-slate-900 dark:text-white">
                {t(h.nilai)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("Alamat pribadi pencipta disensor pada salinan ini.")}
          </p>
          <a
            href="/dokumen/surat-pencatatan-hak-cipta-logo-redaksi.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0b1f3d] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#12305c]"
          >
            {t("Lihat Surat Pencatatan (PDF)")}
          </a>
        </div>
      </section>

      <p className="mt-12 text-sm text-slate-500 dark:text-slate-400">
        {t("Sumber penjelasan makna logo:")}{" "}
        <a
          href={SUMBER_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-red-600 underline-offset-4 hover:underline dark:text-red-400"
        >
          Filosofi Logo PKBM Kartini – Tempurejo – Jember (blog PKBM KARTINI
          Tempurejo, 8 September 2015)
        </a>
        .
      </p>
    </ProfilLayout>
  );
};

export default ProfilFilosofiLogoPage;
