import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBook,
  faChalkboardUser,
  faDoorOpen,
  faLaptop,
  faScissors,
  faWifi,
} from "@fortawesome/free-solid-svg-icons";
import SectionHeading from "./SectionHeading";
import useI18n from "../../i18n/useI18n";

const FACILITIES = [
  { icon: faDoorOpen, label: "Ruang kelas yang nyaman" },
  { icon: faLaptop, label: "Laboratorium komputer" },
  { icon: faBook, label: "Perpustakaan mini" },
  { icon: faScissors, label: "Ruang praktik keterampilan" },
  { icon: faWifi, label: "Akses Wi-Fi gratis" },
];

// Latar navy sebagai jeda visual antar section. Sumber data: halaman Profil.
const FacilitiesSection = () => {
  const { t } = useI18n();

  return (
    <section className="bg-[#0b1f3d] text-white">
      <div className="container mx-auto grid gap-10 px-4 py-14 md:py-20 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeading
            invert
            className="mb-8"
            eyebrow={t("Fasilitas")}
            title={t("Lingkungan Belajar yang Mendukung")}
            desc={t("Kami menyediakan ruang dan sarana belajar yang memadai, agar setiap warga belajar dapat fokus mengejar target pendidikannya.")}
          />

          <div className="flex items-start gap-4 rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-600 text-white">
              <FontAwesomeIcon icon={faChalkboardUser} />
            </span>
            <div>
              <h3 className="font-bold">{t("Tim pengajar berpengalaman")}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">
                {t("Didukung tenaga pendidik yang berpengalaman dalam pendidikan kesetaraan dan siap membimbing warga belajar hingga lulus.")}
              </p>
            </div>
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2">
          {FACILITIES.map((f) => (
            <li
              key={f.label}
              className="flex items-center gap-4 rounded-xl bg-white/5 px-5 py-4 ring-1 ring-white/10 transition hover:bg-white/10"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/10 text-red-300">
                <FontAwesomeIcon icon={f.icon} />
              </span>
              <span className="text-sm font-semibold">{t(f.label)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default FacilitiesSection;
