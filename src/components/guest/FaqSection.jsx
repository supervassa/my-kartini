import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import SectionHeading from "./SectionHeading";
import useI18n from "../../i18n/useI18n";

// Jawaban dibuat umum dan tidak memuat angka biaya/jadwal, karena nilainya bisa berubah.
// Detail terbaru diarahkan ke halaman Kontak.
const FAQ = [
  {
    q: "Apa itu Kejar Paket A, B, dan C?",
    a: "Program pendidikan kesetaraan yang diselenggarakan melalui PKBM. Paket A setara SD, Paket B setara SMP, dan Paket C setara SMA.",
  },
  {
    q: "Apakah ijazah Paket setara dengan sekolah formal?",
    a: "Ya. Lulusan Paket A, B, dan C memperoleh ijazah yang setara dengan jenjang pendidikan formal sesuai program yang diikuti.",
  },
  {
    q: "Bagaimana cara mendaftar?",
    a: "Isi formulir pada halaman Daftar, lakukan pembayaran biaya pendaftaran dalam batas waktu 48 jam, lalu tunggu verifikasi dari admin.",
  },
  {
    q: "Di mana lokasi PKBM KARTINI?",
    a: "Di Jl. KH. Abd. Aziz, Gg. Koramil No. 30, Dusun Sumberketangi, Desa Tempurejo, Kec. Tempurejo, Kabupaten Jember. Lihat peta pada bagian Lokasi & Kontak.",
  },
  {
    q: "Di mana saya bisa menanyakan biaya dan jadwal belajar?",
    a: "Silakan hubungi sekretariat melalui halaman Kontak atau datang langsung ke lokasi kami untuk informasi biaya dan jadwal terbaru.",
  },
];

const FaqSection = () => {
  const { t } = useI18n();

  return (
    <section
      id="faq"
      className="scroll-mt-24 bg-white transition-colors dark:bg-slate-900"
    >
      <div className="container mx-auto grid gap-10 px-4 py-14 md:py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <SectionHeading
          className="mb-0"
          eyebrow={t("Tanya Jawab")}
          title={t("Pertanyaan yang Sering Diajukan")}
          desc={t("Jawaban singkat untuk pertanyaan umum calon warga belajar. Tidak menemukan jawaban? Hubungi kami.")}
        />

        <div className="space-y-3">
          {FAQ.map((item) => (
            <details
              key={item.q}
              className="group rounded-xl bg-gray-50 ring-1 ring-slate-200 transition open:bg-white open:shadow-md dark:bg-slate-950 dark:ring-slate-800 dark:open:bg-slate-800"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold text-slate-900 dark:text-white [&::-webkit-details-marker]:hidden">
                {t(item.q)}
                <FontAwesomeIcon
                  icon={faChevronDown}
                  className="shrink-0 text-red-600 transition-transform group-open:rotate-180 dark:text-red-400"
                />
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t(item.a)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FaqSection;
