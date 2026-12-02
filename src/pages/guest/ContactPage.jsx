import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faEnvelope,
  faLocationDot,
  faPhone,
} from "@fortawesome/free-solid-svg-icons";
import PageShell from "../../components/guest/PageShell";
import { SOCIAL_ICONS } from "../../components/guest/socialIcons";
import { CONTACT_INFO } from "../../config/contactInfo";
import useI18n from "../../i18n/useI18n";

const ContactPage = () => {
  const { t } = useI18n();
  const {
    addressLines,
    googleMapsUrl,
    mapEmbedSrc,
    phone,
    email,
    socials = [],
  } = CONTACT_INFO;

  // Baris kontak hanya tampil bila datanya sudah diisi di config/contactInfo.js.
  const rows = [
    {
      key: "alamat",
      icon: faLocationDot,
      label: t("Alamat"),
      content: (
        <address className="not-italic leading-relaxed">
          {addressLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      ),
    },
    phone && {
      key: "telepon",
      icon: faPhone,
      label: t("Telepon"),
      content: (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, "")}`}
          className="font-semibold text-red-600 hover:underline dark:text-red-400"
        >
          {phone}
        </a>
      ),
    },
    email && {
      key: "email",
      icon: faEnvelope,
      label: t("Email"),
      content: (
        <a
          href={`mailto:${email}`}
          className="break-all font-semibold text-red-600 hover:underline dark:text-red-400"
        >
          {email}
        </a>
      ),
    },
    ...socials.map((s) => ({
      key: `sosial-${s.id}`,
      icon: SOCIAL_ICONS[s.id],
      label: s.label,
      content: (
        <a
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-semibold text-red-600 hover:underline dark:text-red-400"
        >
          {s.handle}
        </a>
      ),
    })),
  ].filter(Boolean);

  return (
    <PageShell
      title={t("Kontak")}
      eyebrow={t("Hubungi Kami")}
      desc={t("Hubungi sekretariat PKBM KARTINI atau kunjungi lokasi kami di Jember.")}
    >
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          {rows.map((r) => (
            <div
              key={r.key}
              className="flex gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
                <FontAwesomeIcon icon={r.icon} />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {r.label}
                </h2>
                <div className="mt-1 text-slate-800 dark:text-slate-200">
                  {r.content}
                </div>
              </div>
            </div>
          ))}

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0b1f3d] transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
          >
            {t("Buka di Google Maps")}
            <FontAwesomeIcon icon={faArrowRight} />
          </a>

          <div className="rounded-2xl bg-[#0b1f3d] p-6 text-white">
            <p className="font-bold">{t("Ingin mendaftar?")}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">
              {t("Isi formulir pendaftaran calon warga belajar secara online, lalu ikuti langkah berikutnya.")}
            </p>
            <Link
              to="/daftar"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-500"
            >
              {t("Daftar Calon Warga Belajar")}
              <FontAwesomeIcon icon={faArrowRight} />
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-200 lg:col-span-3 dark:ring-slate-800">
          <iframe
            title={t("Peta lokasi PKBM KARTINI")}
            src={mapEmbedSrc}
            className="h-[360px] w-full md:h-full md:min-h-[560px]"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      </div>
    </PageShell>
  );
};

export default ContactPage;
