import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";
import LogoPKBM from "../../assets/logo.png";
import { CONTACT_INFO } from "../../config/contactInfo";
import useI18n from "../../i18n/useI18n";
import useStatistikKunjungan from "../../hooks/useStatistikKunjungan";
import AnimatedNumber from "../common/AnimatedNumber";
import { SOCIAL_ICONS } from "./socialIcons";

const NAV = [
  { to: "/", label: "Beranda" },
  { to: "/profil", label: "Profil" },
  { to: "/berita", label: "Berita" },
  { to: "/kontak", label: "Kontak" },
  { to: "/profil/sdm", label: "Sumber Daya Manusia" },
  { to: "/daftar", label: "Daftar Calon Warga Belajar" },
  { to: "/login", label: "Masuk" },
];

const PROGRAM = [
  "Kejar Paket A (setara SD)",
  "Kejar Paket B (setara SMP)",
  "Kejar Paket C (setara SMA)",
  "Pendidikan Keterampilan",
];

const TITLE_CLASS =
  "mb-4 text-xs font-bold uppercase tracking-[0.18em] text-slate-400";

const Footer = () => {
  const { t, locale } = useI18n();
  const { data: statistik } = useStatistikKunjungan();
  const { addressLines, googleMapsUrl, socials } = CONTACT_INFO;
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-[#0b1f3d] text-white">
      <div className="container mx-auto grid gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link to="/" className="inline-flex items-center gap-3">
            <img
              src={LogoPKBM}
              alt=""
              className="h-11 w-11 rounded-lg bg-white/95 object-contain p-1"
            />
            <span className="text-lg font-bold">PKBM KARTINI</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-300">
            {t(
              "Membangun generasi cerdas dan mandiri melalui pendidikan non-formal yang berkualitas dan inklusif.",
            )}
          </p>
          {socials?.length > 0 && (
            <ul className="mt-5 flex gap-2">
              {socials.map((s) => (
                <li key={s.id}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("Ikuti kami di {nama}", { nama: s.label })}
                    title={s.label}
                    className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-slate-200 transition hover:bg-red-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                  >
                    <FontAwesomeIcon icon={SOCIAL_ICONS[s.id]} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label={t("Navigasi footer")}>
          <h2 className={TITLE_CLASS}>{t("Navigasi")}</h2>
          <ul className="space-y-2.5 text-sm">
            {NAV.map((n) => (
              <li key={n.to}>
                <Link
                  to={n.to}
                  className="text-slate-300 transition hover:text-white"
                >
                  {t(n.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className={TITLE_CLASS}>{t("Program")}</h2>
          <ul className="space-y-2.5 text-sm">
            {PROGRAM.map((p) => (
              <li key={p}>
                <Link
                  to="/profil"
                  className="text-slate-300 transition hover:text-white"
                >
                  {t(p)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className={TITLE_CLASS}>{t("Alamat")}</h2>
          <address className="not-italic text-sm leading-relaxed text-slate-300">
            {addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-red-400 transition hover:text-red-300"
          >
            {t("Buka di Google Maps")}
            <FontAwesomeIcon icon={faArrowRight} />
          </a>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container mx-auto flex flex-col gap-2 px-4 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t("© {year} PKBM KARTINI. Hak cipta dilindungi.", { year })}{" "}
            <Link
              to="/kebijakan-privasi"
              className="ml-2 text-slate-300 underline-offset-4 hover:text-white hover:underline"
            >
              {t("Kebijakan Privasi")}
            </Link>
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {statistik && (
              <p>
                {t("Pengunjung")}{" "}
                <AnimatedNumber
                  value={statistik.total}
                  locale={locale}
                  className="font-semibold text-slate-300"
                />
                <span className="mx-2 text-slate-600">·</span>
                {t("Hari ini")}{" "}
                <span className="font-semibold text-slate-300">
                  {statistik.hariIni.toLocaleString(locale)}
                </span>
              </p>
            )}
            <p>{t("Jember, Jawa Timur")}</p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
