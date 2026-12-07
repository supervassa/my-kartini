import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBook,
  faBookOpen,
  faDoorOpen,
  faGraduationCap,
  faLaptop,
  faWifi,
  faBookmark,
  faLocationDot,
  faArrowRight,
  faChalkboardUser,
} from "@fortawesome/free-solid-svg-icons";
import ProfilLayout from "../../components/guest/ProfilLayout";
import SectionHeading from "../../components/guest/SectionHeading";
import useJumlahWbAktif from "../../hooks/useJumlahWbAktif";
import useI18n from "../../i18n/useI18n";
import { CONTACT_INFO } from "../../config/contactInfo";

const PAKET_STATS = [
  { paket: "Paket A", setara: "Setara SD" },
  { paket: "Paket B", setara: "Setara SMP" },
  { paket: "Paket C", setara: "Setara SMA" },
];

const PROGRAMS = [
  {
    icon: faBook,
    id: "kejar-paket-a",
    judul: "Kejar Paket A",
    desc: "Pendidikan kesetaraan tingkat Sekolah Dasar (SD).",
  },
  {
    icon: faBookOpen,
    id: "kejar-paket-b",
    judul: "Kejar Paket B",
    desc: "Pendidikan kesetaraan tingkat Sekolah Menengah Pertama (SMP).",
  },
  {
    icon: faGraduationCap,
    id: "kejar-paket-c",
    judul: "Kejar Paket C",
    desc: "Pendidikan kesetaraan tingkat Sekolah Menengah Atas (SMA).",
  },
  {
    icon: faLaptop,
    id: "pendidikan-keterampilan",
    judul: "Pendidikan Keterampilan",
    desc: "Pelatihan vokasi seperti komputer, menjahit, dan kewirausahaan.",
  },
];

const FACILITIES = [
  { icon: faDoorOpen, label: "Ruang Kelas Nyaman" },
  { icon: faLaptop, label: "Laboratorium Komputer" },
  { icon: faBookmark, label: "Perpustakaan Mini" },
  { icon: faBook, label: "Ruang Praktik Keterampilan" },
  { icon: faWifi, label: "Akses Wi-Fi Gratis" },
];

const ProfilePage = () => {
  const { t, locale } = useI18n();
  const location = useLocation();
  // Menu Program di navbar mengarah ke anchor, mis. /profil#kejar-paket-a. Geser ke kartu itu.
  useEffect(() => {
    if (!location.hash) return;
    document
      .getElementById(location.hash.slice(1))
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash]);
  const { data: jumlah, loading } = useJumlahWbAktif();
  const total = jumlah
    ? PAKET_STATS.reduce((sum, p) => sum + (jumlah[p.paket] ?? 0), 0)
    : null;

  return (
    <ProfilLayout
      title={t("Sejarah Singkat")}
      desc={t(
        "Mengenal lebih dekat pusat kegiatan belajar masyarakat yang berdedikasi untuk pendidikan non-formal inklusif dan berkualitas.",
      )}
    >
      <div className="grid gap-12 lg:grid-cols-3">
        <div className="space-y-14 lg:col-span-2">
          <section>
            <SectionHeading
              eyebrow={t("Latar Belakang")}
              title={t("Sejarah & Profil Lembaga")}
              className="mb-6"
            />
            <div className="space-y-4 leading-relaxed text-gray-700 dark:text-slate-300">
              <p>
                {t(
                  "PKBM KARTINI didirikan dengan semangat untuk memberikan akses pendidikan yang merata bagi seluruh lapisan masyarakat, terutama bagi mereka yang putus sekolah atau tidak memiliki kesempatan mengenyam pendidikan formal.",
                )}
              </p>
              <p>
                {t(
                  "Sebagai lembaga pendidikan non-formal, kami berkomitmen untuk menyelenggarakan program pembelajaran yang adaptif, inovatif, dan relevan dengan kebutuhan dunia kerja serta pengembangan karakter mandiri.",
                )}
              </p>
            </div>
          </section>

          <section>
            <SectionHeading
              eyebrow={t("Dasar Hukum")}
              title={t("Legalitas Lembaga")}
              className="mb-6"
            />
            <ul className="space-y-4">
              <li className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-50 text-sm font-bold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                  1
                </span>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {t("Akta Pendirian Nomor 01")}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {t(
                      "Tanggal 08 Januari 2025, dibuat di hadapan Alfian Khunaefi, S.H., M.Kn., Notaris di Jember. Lembaga ini berjalan sejak tahun 2002.",
                    )}
                  </p>
                </div>
              </li>
              <li className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-50 text-sm font-bold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                  2
                </span>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {t("Izin Satuan Pendidikan Non Formal")}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {t(
                      "Izin perpanjangan “PKBM KARTINI” dari Dinas Penanaman Modal dan Pelayanan Terpadu Satu Pintu Kabupaten Jember, Nomor 503/A.1/PKBM-P/004/35.09.325/2023, tanggal 31 Juli 2023.",
                    )}
                  </p>
                </div>
              </li>
            </ul>
          </section>

          <section>
            <SectionHeading
              eyebrow={t("Warga Belajar")}
              title={t("Warga Belajar Aktif Saat Ini")}
              desc={t(
                "Jumlah warga belajar yang berstatus aktif untuk setiap paket.",
              )}
              className="mb-6"
            />

            {loading ? (
              <div className="grid gap-4 sm:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
                  />
                ))}
              </div>
            ) : !jumlah ? (
              <p className="rounded-xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
                {t(
                  "Data belum dapat dimuat. Silakan coba lagi beberapa saat lagi.",
                )}
              </p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  {PAKET_STATS.map((p) => (
                    <div
                      key={p.paket}
                      className="rounded-2xl border-t-4 border-t-red-600 bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
                    >
                      <p className="text-xs font-bold uppercase tracking-wide text-red-600 dark:text-red-400">
                        {t(p.setara)}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {p.paket}
                      </p>
                      <p className="mt-3 text-4xl font-extrabold leading-none text-[#0b1f3d] dark:text-white">
                        {(jumlah[p.paket] ?? 0).toLocaleString(locale)}
                      </p>
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        {t("warga belajar aktif")}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
                  {t("Total")}{" "}
                  <span className="font-bold text-[#0b1f3d] dark:text-white">
                    {total.toLocaleString(locale)}
                  </span>{" "}
                  {t("warga belajar aktif.")}
                </p>
              </>
            )}
          </section>

          <section>
            <SectionHeading
              eyebrow={t("Program")}
              title={t("Program Pendidikan")}
              className="mb-6"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {PROGRAMS.map((p, idx) => (
                <div
                  key={p.judul}
                  id={p.id}
                  className={`scroll-mt-24 flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 border-t-4 ${
                    idx % 2 === 0
                      ? "border-t-red-600"
                      : "border-t-[#0b1f3d] dark:border-t-slate-500"
                  }`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#0b1f3d] text-white dark:bg-red-500/15 dark:text-red-400">
                    <FontAwesomeIcon icon={p.icon} />
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                    {t(p.judul)}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {t(p.desc)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-8">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            <h3 className="mb-4 border-b-2 border-red-600 pb-2 text-lg font-bold text-[#0b1f3d] dark:text-white">
              {t("Fasilitas Lembaga")}
            </h3>
            <ul className="space-y-3 text-sm text-gray-700 dark:text-slate-300">
              {FACILITIES.map((f) => (
                <li key={f.label} className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
                    <FontAwesomeIcon icon={f.icon} className="h-3.5 w-3.5" />
                  </span>
                  {t(f.label)}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-3 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
                <FontAwesomeIcon icon={faChalkboardUser} className="h-4 w-4" />
              </span>
              <h3 className="font-bold text-[#0b1f3d] dark:text-white">
                {t("Tim Pengajar")}
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-gray-600 dark:text-slate-400">
              {t(
                "Didukung tenaga pendidik profesional, bersertifikasi, dan berpengalaman dalam pendidikan kesetaraan.",
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-[#0b1f3d] p-6 text-white shadow-md">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-red-300">
                <FontAwesomeIcon icon={faLocationDot} className="h-4 w-4" />
              </span>
              <h3 className="font-bold">{t("Hubungi Kami")}</h3>
            </div>
            <div className="space-y-3 text-sm text-gray-300">
              <p>
                <strong className="text-white">{t("Alamat:")}</strong>
                <br />
                {CONTACT_INFO.addressLines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </p>
              {CONTACT_INFO.phone && (
                <p>
                  <strong className="text-white">{t("Telepon:")}</strong>
                  <br />
                  {CONTACT_INFO.phone}
                </p>
              )}
              {CONTACT_INFO.email && (
                <p>
                  <strong className="text-white">{t("Email:")}</strong>
                  <br />
                  {CONTACT_INFO.email}
                </p>
              )}
            </div>
            <a
              href={CONTACT_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-red-400 transition hover:text-red-300"
            >
              {t("Lihat di Google Maps")}
              <FontAwesomeIcon icon={faArrowRight} />
            </a>
          </div>
        </aside>
      </div>
    </ProfilLayout>
  );
};

export default ProfilePage;
