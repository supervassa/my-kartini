import ProfilLayout, { ProfilEmpty } from "../../components/guest/ProfilLayout";
import { PIMPINAN } from "../../config/profilLembaga";
import useI18n from "../../i18n/useI18n";

const inisial = (nama) =>
  nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

const ProfilPimpinanPage = () => {
  const { t } = useI18n();

  return (
    <ProfilLayout
      title={t("Pimpinan")}
      desc={t("Pimpinan yang mengelola penyelenggaraan PKBM KARTINI.")}
    >
      {PIMPINAN.length === 0 ? (
        <ProfilEmpty label="Data pimpinan" />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PIMPINAN.map((p) => (
            <div
              key={p.nama}
              className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            >
              {p.foto ? (
                <img
                  src={p.foto}
                  alt={p.nama}
                  loading="lazy"
                  className="h-16 w-16 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#0b1f3d] text-lg font-bold text-white">
                  {inisial(p.nama)}
                </span>
              )}
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-white">
                  {p.nama}
                </p>
                <p className="text-sm text-red-600 dark:text-red-400">
                  {t(p.jabatan)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </ProfilLayout>
  );
};

export default ProfilPimpinanPage;
