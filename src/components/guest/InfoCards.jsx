import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBook,
  faBookOpen,
  faGraduationCap,
  faLaptop,
  faArrowRight,
} from "@fortawesome/free-solid-svg-icons";
import SectionHeading from "./SectionHeading";
import useJumlahWbAktif from "../../hooks/useJumlahWbAktif";
import useI18n from "../../i18n/useI18n";
import AnimatedNumber from "../common/AnimatedNumber";

// Keempat kartu mengarah ke /profil, yang memuat visi-misi, detail program, fasilitas, dan tim pengajar.
// `paket` dipakai untuk mencocokkan jumlah WB aktif. Kartu keterampilan tidak punya paket.
const PROGRAMS = [
  {
    icon: faBook,
    judul: "Kejar Paket A",
    paket: "Paket A",
    setara: "Setara SD",
    desc: "Pendidikan kesetaraan tingkat Sekolah Dasar bagi warga yang ingin menuntaskan pendidikan dasar.",
  },
  {
    icon: faBookOpen,
    judul: "Kejar Paket B",
    paket: "Paket B",
    setara: "Setara SMP",
    desc: "Pendidikan kesetaraan tingkat Sekolah Menengah Pertama untuk melanjutkan jenjang belajar.",
  },
  {
    icon: faGraduationCap,
    judul: "Kejar Paket C",
    paket: "Paket C",
    setara: "Setara SMA",
    desc: "Pendidikan kesetaraan tingkat Sekolah Menengah Atas sebagai bekal kuliah atau bekerja.",
  },
  {
    icon: faLaptop,
    judul: "Pendidikan Keterampilan",
    paket: null,
    setara: "Pelatihan vokasi",
    desc: "Pelatihan komputer, menjahit, dan kewirausahaan untuk bekal kerja maupun usaha mandiri.",
  },
];

const InfoCards = () => {
  // jumlahPerPaket = null saat belum dimuat atau gagal; angka tidak ditampilkan.
  const { data: jumlahPerPaket } = useJumlahWbAktif();
  const { t, locale } = useI18n();

  return (
    <section
      id="program"
      className="scroll-mt-24 bg-white transition-colors dark:bg-slate-900"
    >
      <div className="container mx-auto px-4 py-14 md:py-20">
        <SectionHeading
          eyebrow={t("Program")}
          title={t("Program Pendidikan Kesetaraan")}
          desc={t("Setiap program dirancang untuk membantu warga belajar memperoleh ijazah kesetaraan atau keterampilan yang siap dipakai.")}
        />

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROGRAMS.map((p) => {
            const jumlah =
              p.paket && jumlahPerPaket ? jumlahPerPaket[p.paket] : undefined;
            return (
              <Link
                key={p.judul}
                to="/profil"
                className="group flex flex-col rounded-2xl bg-gray-50 p-6 ring-1 ring-slate-200 transition hover:-translate-y-1 hover:bg-white hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:bg-slate-950 dark:ring-slate-800 dark:hover:bg-slate-800"
              >
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#0b1f3d] text-white dark:bg-red-500/15 dark:text-red-400">
                  <FontAwesomeIcon icon={p.icon} />
                </span>
                <span className="mt-5 text-xs font-bold uppercase tracking-wide text-red-600 dark:text-red-400">
                  {t(p.setara)}
                </span>
                <span className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {t(p.judul)}
                </span>
                <span className="mt-2 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {t(p.desc)}
                </span>

                {jumlah !== undefined && (
                  <span className="mt-5 flex items-baseline gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
                    <span className="text-3xl font-extrabold leading-none text-[#0b1f3d] dark:text-white">
                      <AnimatedNumber value={jumlah} locale={locale} />
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t("warga belajar aktif")}
                    </span>
                  </span>
                )}

                <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#0b1f3d] dark:text-slate-200">
                  {t("Selengkapnya")}
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default InfoCards;
