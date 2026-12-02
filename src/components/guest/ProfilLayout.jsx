import { Link, NavLink } from "react-router-dom";
import PageShell from "./PageShell";
import useI18n from "../../i18n/useI18n";

const PROFIL_TABS = [
  { to: "/profil", label: "Sejarah Singkat", end: true },
  { to: "/profil/visi-misi", label: "Visi & Misi" },
  { to: "/profil/pimpinan", label: "Pimpinan" },
  { to: "/profil/struktur", label: "Struktur Organisasi" },
  { to: "/profil/sdm", label: "Sumber Daya Manusia" },
  { to: "/profil/tenaga-pengajar", label: "Tenaga Pengajar" },
  { to: "/profil/filosofi-logo", label: "Filosofi Logo" },
];

// Halaman-halaman Profil: PageShell dengan tab antar-halaman profil di bawah judul.
const ProfilLayout = ({ title, desc, children }) => {
  const { t } = useI18n();

  return (
    <PageShell
      title={title}
      desc={desc}
      belowHeader={
        <div className="border-b border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <nav
            aria-label={t("Menu profil")}
            className="no-scrollbar container mx-auto flex gap-1 overflow-x-auto px-4"
          >
            {PROFIL_TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap border-b-2 px-3 py-3.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? "border-red-600 text-red-600 dark:border-red-400 dark:text-red-400"
                      : "border-transparent text-gray-600 hover:text-[#0b1f3d] dark:text-slate-400 dark:hover:text-white"
                  }`
                }
              >
                {t(tab.label)}
              </NavLink>
            ))}
          </nav>
        </div>
      }
    >
      {children}
    </PageShell>
  );
};

// Pengganti daftar saat data belum diisi di config/profilLembaga.js.
export const ProfilEmpty = ({ label }) => {
  const { t } = useI18n();

  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
      <p className="font-semibold text-slate-800 dark:text-white">
        {t("{label} sedang disiapkan", { label: t(label) })}
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
        {t("Untuk informasi lebih lanjut, silakan hubungi sekretariat melalui")}{" "}
        <Link
          to="/kontak"
          className="font-semibold text-red-600 hover:underline dark:text-red-400"
        >
          {t("halaman Kontak")}
        </Link>
        {t(".")}
      </p>
    </div>
  );
};

export default ProfilLayout;
