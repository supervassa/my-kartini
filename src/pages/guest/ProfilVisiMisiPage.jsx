import ProfilLayout from "../../components/guest/ProfilLayout";
import useI18n from "../../i18n/useI18n";

// Teks visi, misi, dan azas-tujuan mengikuti Akta Pendirian Nomor 01 tanggal 08-01-2025.
const VISI =
  "Mewujudkan pendidikan kesetaraan dan kecakapan hidup yang bermutu sebagai pendidikan alternatif dalam pengembangan kualitas sumber daya manusia yang berpengetahuan luas, inovatif, dan berintegritas.";

const MISI = [
  "Sebagai penyelenggara pendidikan yang mampu menghasilkan lulusan berkualitas dan kompeten sehingga nantinya dapat berkompetisi di bidang keilmuan, keterampilan, dan berakhlak mulia.",
  "Sebagai penyelenggara pendidikan yang berkualitas, khususnya di bidang Pendidikan Non Formal.",
  "Sebagai penyedia akses pendidikan yang setara bagi semua lapisan masyarakat.",
];

const AZAS =
  "Lembaga berlandaskan Pancasila dan Undang-Undang Dasar 1945, serta berakidah Islam Ahlus Sunnah Wal Jama'ah.";

const TUJUAN =
  "Lembaga alternatif untuk mendapatkan pendidikan, keterampilan, dan pembentukan karakter setara Sekolah Dasar (SD), Sekolah Menengah Pertama (SMP), dan Sekolah Menengah Atas (SMA).";

const ProfilVisiMisiPage = () => {
  const { t } = useI18n();

  return (
    <ProfilLayout
      title={t("Visi & Misi")}
      desc={t(
        "Arah dan tujuan PKBM KARTINI dalam menyelenggarakan pendidikan non-formal.",
      )}
    >
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-2xl bg-[#0b1f3d] p-8 text-white shadow-md md:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-400">
            {t("Visi")}
          </p>
          <p className="mt-5 text-xl font-semibold leading-relaxed md:text-2xl">
            &ldquo;{t(VISI)}&rdquo;
          </p>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 md:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600 dark:text-red-400">
            {t("Misi")}
          </p>
          <ol className="mt-5 space-y-5">
            {MISI.map((m, idx) => (
              <li key={m} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-50 text-sm font-bold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                  {idx + 1}
                </span>
                <span className="leading-relaxed text-slate-700 dark:text-slate-300">
                  {t(m)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <h2 className="text-lg font-bold text-[#0b1f3d] dark:text-white">
            {t("Azas")}
          </h2>
          <p className="mt-3 leading-relaxed text-slate-700 dark:text-slate-300">
            {t(AZAS)}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <h2 className="text-lg font-bold text-[#0b1f3d] dark:text-white">
            {t("Tujuan")}
          </h2>
          <p className="mt-3 leading-relaxed text-slate-700 dark:text-slate-300">
            {t(TUJUAN)}
          </p>
        </div>
      </div>
    </ProfilLayout>
  );
};

export default ProfilVisiMisiPage;
