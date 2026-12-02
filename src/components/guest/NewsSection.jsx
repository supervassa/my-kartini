import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faVideo,
} from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { getNewsThumbnail, formatNewsDate } from "../../utils/newsMedia";
import SectionHeading from "./SectionHeading";
import useI18n from "../../i18n/useI18n";

const COMING_SOON = ["Kalender Akademik", "Jadwal Mata Pelajaran", "Informasi Biaya"];

const NewsSection = () => {
  const { t, locale } = useI18n();
  const [newsList, setNewsList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return liveQuery({
      tables: ["news"],
      load: () =>
        listRows("news", (q) =>
          q.order("created_at", { ascending: false }).limit(3),
        ),
      onData: (rows) => {
        setNewsList(rows);
        setLoading(false);
      },
      onError: (err) => {
        console.error(err);
        setLoading(false);
      },
    });
  }, []);

  return (
    <section className="bg-gray-50 transition-colors dark:bg-slate-950">
      <div className="container mx-auto px-4 py-14 md:py-20">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            className="mb-0"
            eyebrow={t("Kabar Terkini")}
            title={t("Kegiatan dan Berita PKBM Kartini")}
            desc={t("Kegiatan, pengumuman, dan pencapaian warga belajar.")}
          />
          <Link
            to="/berita"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline dark:text-red-400"
          >
            {t("Lihat semua berita")}
            <FontAwesomeIcon icon={faArrowRight} />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
        ) : newsList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            {t("Belum ada berita. Pantau terus halaman ini untuk kabar terbaru.")}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {newsList.map((item) => {
              const imageSrc = getNewsThumbnail(item);
              const isVideo = item.tipeMedia === "video";
              return (
                <Link
                  key={item.id}
                  to={`/berita/${item.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:bg-slate-900 dark:ring-slate-800"
                >
                  <div className="relative aspect-video overflow-hidden bg-slate-200 dark:bg-slate-800">
                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="grid h-full place-items-center">
                        <FontAwesomeIcon
                          icon={faVideo}
                          className="h-6 w-6 text-slate-400"
                        />
                      </div>
                    )}
                    {imageSrc && isVideo && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60">
                          <div className="ml-1 h-0 w-0 border-y-[6px] border-y-transparent border-l-[9px] border-l-white" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <span
                      className={`inline-flex w-fit rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                        isVideo
                          ? "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
                          : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                      }`}
                    >
                      {isVideo ? t("VIDEO") : t("BERITA")}
                    </span>
                    <h3 className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-slate-900 transition-colors group-hover:text-red-600 dark:text-white dark:group-hover:text-red-400">
                      {item.title}
                    </h3>
                    <p className="mt-auto pt-4 text-xs text-slate-500 dark:text-slate-400">
                      {formatNewsDate(item.createdAt, locale)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Belum ada halaman atau PDF tujuan, jadi item ini ditandai "Segera hadir" dan tidak dibuat seolah bisa diklik. */}
        <div className="mt-12 rounded-2xl bg-[#f2efe9] p-6 dark:bg-slate-900 md:p-8">
          <h3 className="font-bold text-[#0b1f3d] dark:text-white">
            {t("Informasi Lainnya")}
          </h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {COMING_SOON.map((label) => (
              <li
                key={label}
                className="flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {t(label)}
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                  {t("Segera hadir")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default NewsSection;
