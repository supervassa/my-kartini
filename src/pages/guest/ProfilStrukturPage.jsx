import ProfilLayout, { ProfilEmpty } from "../../components/guest/ProfilLayout";
import { STRUKTUR } from "../../config/profilLembaga";
import useI18n from "../../i18n/useI18n";

const ProfilStrukturPage = () => {
  const { t } = useI18n();

  return (
    <ProfilLayout
      title={t("Struktur Organisasi")}
      desc={t(
        "Susunan jabatan dan penanggung jawab di lingkungan PKBM KARTINI.",
      )}
    >
      {STRUKTUR.length === 0 ? (
        <ProfilEmpty label="Struktur organisasi" />
      ) : (
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STRUKTUR.map((s, idx) => (
            <li
              key={`${s.jabatan}-${idx}`}
              className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            >
              <span className="text-xs font-bold uppercase tracking-wide text-red-600 dark:text-red-400">
                {t(s.jabatan)}
              </span>
              <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                {s.nama}
              </p>
            </li>
          ))}
        </ol>
      )}
    </ProfilLayout>
  );
};

export default ProfilStrukturPage;
