import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faBookOpen,
  faLocationDot,
  faNewspaper,
  faUserGraduate,
} from "@fortawesome/free-solid-svg-icons";
import useI18n from "../../i18n/useI18n";

const ITEMS = [
  {
    to: "/daftar",
    icon: faUserGraduate,
    title: "Pendaftaran",
    desc: "Daftar sebagai calon warga belajar",
  },
  {
    to: "/berita",
    icon: faNewspaper,
    title: "Berita & Pengumuman",
    desc: "Kabar terbaru seputar kegiatan PKBM",
  },
  {
    to: "/profil",
    icon: faBookOpen,
    title: "Profil & Program",
    desc: "Visi, misi, dan program belajar",
  },
  {
    to: "/kontak",
    icon: faLocationDot,
    title: "Lokasi & Kontak",
    desc: "Datang langsung atau hubungi kami",
  },
];

// Kartu akses cepat yang menumpuk di tepi bawah hero (gaya portal layanan).
const QuickAccess = () => {
  const { t } = useI18n();

  return (
    <section
      aria-label={t("Akses cepat")}
      className="container relative z-10 mx-auto -mt-10 px-4 md:-mt-14"
    >
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {ITEMS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="group flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-lg ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:bg-slate-800 dark:ring-slate-700 md:p-5"
          >
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
              <FontAwesomeIcon icon={item.icon} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold text-slate-900 dark:text-white md:text-base">
                {t(item.title)}
              </span>
              <span className="mt-1 block text-xs leading-snug text-slate-500 dark:text-slate-400">
                {t(item.desc)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
              {t("Buka")}
              <FontAwesomeIcon
                icon={faArrowRight}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default QuickAccess;
