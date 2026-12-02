import ProfilLayout from "../../components/guest/ProfilLayout";
import {
  ADMIN,
  BENDAHARA,
  KETUA,
  PENANGGUNG_JAWAB,
  PENGAWAS,
  SEKRETARIS,
} from "../../config/profilLembaga";
import useDaftarStafPublik from "../../hooks/useDaftarStafPublik";
import useI18n from "../../i18n/useI18n";

const inisial = (nama) =>
  nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

// Penanggung jawab, ketua, sekretaris, dan bendahara diisi lewat config.
// Admin diambil otomatis dari sistem (hanya yang aktif). Pengajar ada di halaman Tenaga Pengajar.
const configOrang = (daftar, judul) =>
  daftar.map((o) => ({ nama: o.nama, sub: o.jabatan || judul }));

const SdmPage = () => {
  const { t } = useI18n();
  const { staf, loading, gagal } = useDaftarStafPublik();

  // Admin: daftar dari config ditambah admin aktif di sistem; nama yang sama hanya sekali.
  const adminSistem = staf
    .filter((s) => s.role === "admin")
    .map((s) => ({ nama: s.nama, sub: "Admin" }));
  const admin = [...new Map(
    [...configOrang(ADMIN, "Admin"), ...adminSistem].map((o) => [o.nama, o]),
  ).values()];

  const groups = [
    {
      key: "pj",
      judul: "Penanggung Jawab",
      orang: configOrang(PENANGGUNG_JAWAB, "Penanggung Jawab"),
    },
    { key: "ketua", judul: "Ketua", orang: configOrang(KETUA, "Ketua") },
    {
      key: "sekretaris",
      judul: "Sekretaris",
      orang: configOrang(SEKRETARIS, "Sekretaris"),
    },
    {
      key: "bendahara",
      judul: "Bendahara",
      orang: configOrang(BENDAHARA, "Bendahara"),
    },
    {
      key: "pengawas",
      judul: "Pengawas",
      orang: configOrang(PENGAWAS, "Pengawas"),
    },
    { key: "admin", judul: "Admin", orang: admin, dariSistem: true },
  ];

  const totalOrang = groups.reduce((sum, g) => sum + g.orang.length, 0);

  return (
    <ProfilLayout
      title={t("Sumber Daya Manusia")}
      desc={t(
        "Orang-orang yang menjalankan layanan belajar dan administrasi PKBM KARTINI.",
      )}
    >
      <div className="mb-12 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 pb-8 dark:border-slate-800">
        <p className="text-4xl font-extrabold text-[#0b1f3d] dark:text-white">
          {loading ? "…" : totalOrang}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t(
            "orang dalam kepengurusan dan administrasi PKBM KARTINI",
          )}
        </p>
      </div>

      <div className="space-y-14">
        {groups.map((g, idx) => {
          const sedangMemuat = g.dariSistem && loading;
          return (
            <section key={g.key} aria-labelledby={`sdm-${g.key}`}>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-baseline gap-3">
                  <span className="text-xs font-bold text-red-600 dark:text-red-400">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h2
                    id={`sdm-${g.key}`}
                    className="text-xl font-bold text-[#0b1f3d] dark:text-white"
                  >
                    {t(g.judul)}
                  </h2>
                </div>
                {!sedangMemuat && (
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {t("{n} orang", { n: g.orang.length })}
                  </span>
                )}
              </div>

              {sedangMemuat ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
                    />
                  ))}
                </div>
              ) : g.orang.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {g.dariSistem && gagal
                    ? t("Data belum dapat dimuat. Silakan coba lagi nanti.")
                    : t("Data sedang disiapkan.")}
                </p>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.orang.map((o, i) => (
                    <li
                      key={`${o.nama}-${i}`}
                      className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
                    >
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#0b1f3d] text-sm font-bold text-white">
                        {inisial(o.nama)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {o.nama}
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {t(o.sub)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </ProfilLayout>
  );
};

export default SdmPage;
