import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faGraduationCap,
} from "@fortawesome/free-solid-svg-icons";
import HeroImage from "../../assets/hero-image.jpeg";
import useI18n from "../../i18n/useI18n";

const PAKET_LEVELS = [
  { label: "Paket A", setara: "Setara SD" },
  { label: "Paket B", setara: "Setara SMP" },
  { label: "Paket C", setara: "Setara SMA" },
];

// Hero selalu berlatar navy (tidak ikut tema) agar kontras teks tetap aman di light & dark.
const Hero = () => {
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden bg-[#0b1f3d] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-red-600/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl" />
      </div>

      <div className="container relative mx-auto grid items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20 lg:py-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-slate-100 ring-1 ring-white/20">
            <FontAwesomeIcon icon={faGraduationCap} />
            {t("PKBM KARTINI · Jember")}
          </p>

          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            {t("PKBM Kartini Jember")}{" "}
            <span className="text-red-400">{t("– Pendidikan Kesetaraan Paket A, B, dan C")}</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200/90 sm:text-lg">
            {t("Pusat Kegiatan Belajar Masyarakat (PKBM) KARTINI menghadirkan layanan pendidikan non-formal yang berkualitas, inklusif, dan berorientasi pada kemandirian warga belajar.")}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/daftar"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-red-600 px-6 py-3 font-bold text-white shadow-lg shadow-red-900/40 transition hover:-translate-y-0.5 hover:bg-red-500"
            >
              {t("Daftar Sekarang")}
              <FontAwesomeIcon icon={faArrowRight} />
            </Link>
            <a
              href="#program"
              className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10"
            >
              {t("Lihat Program")}
            </a>
          </div>

          <dl className="mt-10 grid max-w-md grid-cols-3 gap-3">
            {PAKET_LEVELS.map((p) => (
              <div
                key={p.label}
                className="rounded-xl bg-white/5 px-3 py-3 ring-1 ring-white/10"
              >
                <dt className="text-sm font-bold">{t(p.label)}</dt>
                <dd className="text-xs text-slate-300">{t(p.setara)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <img
            src={HeroImage}
            alt={t("Kegiatan belajar warga PKBM KARTINI")}
            className="aspect-[4/3] w-full rounded-2xl object-cover shadow-2xl ring-1 ring-white/10"
          />
        </div>
      </div>
    </section>
  );
};

export default Hero;
