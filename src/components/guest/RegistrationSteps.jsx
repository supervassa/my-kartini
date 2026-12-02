import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faChalkboardUser,
  faClipboardCheck,
  faCreditCard,
  faUserCheck,
} from "@fortawesome/free-solid-svg-icons";
import SectionHeading from "./SectionHeading";
import useI18n from "../../i18n/useI18n";

// Alur mengikuti proses pendaftaran di aplikasi: formulir → pembayaran (batas 48 jam) → verifikasi admin → aktif.
const STEPS = [
  {
    icon: faClipboardCheck,
    judul: "Isi formulir",
    desc: "Lengkapi data diri pada halaman pendaftaran calon warga belajar.",
  },
  {
    icon: faCreditCard,
    judul: "Bayar biaya pendaftaran",
    desc: "Lakukan pembayaran lalu unggah bukti transfer. Batas waktu pembayaran 48 jam.",
  },
  {
    icon: faUserCheck,
    judul: "Verifikasi admin",
    desc: "Admin meninjau bukti pembayaran dan memproses pendaftaran Anda.",
  },
  {
    icon: faChalkboardUser,
    judul: "Mulai belajar",
    desc: "Lengkapi profil, lalu ikuti jadwal belajar bersama tutor.",
  },
];

const RegistrationSteps = () => {
  const { t } = useI18n();

  return (
    <section className="bg-gray-50 transition-colors dark:bg-slate-950">
      <div className="container mx-auto px-4 py-14 md:py-20">
        <SectionHeading
          eyebrow={t("Alur Pendaftaran")}
          title={t("Informasi Pendaftaran Peserta Didik")}
          desc={t("Proses pendaftaran dibuat sesederhana mungkin. Ikuti langkah berikut dan pantau statusnya dari akun Anda.")}
        />

        <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, idx) => (
            <li
              key={step.judul}
              className="relative rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            >
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-red-600 text-white shadow-md shadow-red-600/30">
                  <FontAwesomeIcon icon={step.icon} />
                </span>
                <span className="text-3xl font-black text-slate-200 dark:text-slate-700">
                  {String(idx + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900 dark:text-white">
                {t(step.judul)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {t(step.desc)}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col items-start gap-3 rounded-2xl bg-[#0b1f3d] p-6 text-white sm:flex-row sm:items-center sm:justify-between md:p-8">
          <p className="max-w-xl text-sm leading-relaxed text-slate-200 md:text-base">
            {t("Sudah siap? Mulai pendaftaran sekarang, atau hubungi kami jika ada pertanyaan sebelum mendaftar.")}
          </p>
          <Link
            to="/daftar"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-red-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-500"
          >
            {t("Mulai Pendaftaran")}
            <FontAwesomeIcon icon={faArrowRight} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default RegistrationSteps;
