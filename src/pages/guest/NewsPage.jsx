import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faVideo } from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { getNewsThumbnail, formatNewsDate } from "../../utils/newsMedia";
import PageShell from "../../components/guest/PageShell";
import useI18n from "../../i18n/useI18n";

const PER_PAGE = 9;

const FILTERS = [
  { key: "semua", label: "Semua" },
  { key: "gambar", label: "Berita" },
  { key: "video", label: "Video" },
];

// Perkiraan waktu baca: sekitar 200 kata per menit, minimal 1 menit.
const menitBaca = (teks = "") => {
  const jumlahKata = teks.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(jumlahKata / 200));
};

const NewsCard = ({ news }) => {
  const { t, locale } = useI18n();
  const imageSrc = getNewsThumbnail(news);
  const isVideo = news.tipeMedia === "video";

  return (
    <Link
      to={`/berita/${news.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:bg-slate-900 dark:ring-slate-800"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={news.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center">
            <FontAwesomeIcon icon={faVideo} className="h-7 w-7 text-slate-400" />
          </div>
        )}
        {imageSrc && isVideo && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60">
              <div className="ml-1 h-0 w-0 border-y-[7px] border-y-transparent border-l-[11px] border-l-white" />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`rounded-full px-2.5 py-0.5 font-bold tracking-wide ${
              isVideo
                ? "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
                : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
            }`}
          >
            {isVideo ? t("VIDEO") : t("BERITA")}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {formatNewsDate(news.createdAt, locale)}
          </span>
        </div>

        <h2 className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-slate-900 transition-colors group-hover:text-red-600 dark:text-white dark:group-hover:text-red-400">
          {news.title}
        </h2>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {news.deskripsi}
        </p>
        {!isVideo && (
          <p className="mt-auto pt-4 text-xs font-medium text-slate-500 dark:text-slate-400">
            {t("{menit} menit baca", { menit: menitBaca(news.deskripsi) })}
          </p>
        )}
      </div>
    </Link>
  );
};

const NewsPage = () => {
  const { t } = useI18n();
  const [newsList, setNewsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("semua");
  const [page, setPage] = useState(1);

  useEffect(() => {
    return liveQuery({
      tables: ["news"],
      load: () =>
        listRows("news", (q) => q.order("created_at", { ascending: false })),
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

  const hitungFilter = (key) =>
    key === "semua"
      ? newsList.length
      : newsList.filter((n) => n.tipeMedia === key).length;

  const filtered =
    filter === "semua" ? newsList : newsList.filter((n) => n.tipeMedia === filter);
  const totalHalaman = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const halaman = Math.min(page, totalHalaman);
  const tampil = filtered.slice((halaman - 1) * PER_PAGE, halaman * PER_PAGE);

  const pilihFilter = (key) => {
    setFilter(key);
    setPage(1);
  };

  return (
    <PageShell
      title={t("Berita")}
      eyebrow={t("Kabar Terbaru")}
      desc={t("Pengumuman, kegiatan, dan pencapaian warga belajar PKBM KARTINI.")}
    >
      <div className="mb-8 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const aktif = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => pilihFilter(f.key)}
              aria-pressed={aktif}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                aktif
                  ? "bg-[#0b1f3d] text-white"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
              }`}
            >
              {t(f.label)}
              <span
                className={`ml-2 ${
                  aktif ? "text-slate-300" : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {hitungFilter(f.key)}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : newsList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {t("Belum ada berita. Pantau terus halaman ini untuk kabar terbaru.")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {filter === "video"
            ? t("Belum ada video yang tampil.")
            : t("Belum ada berita yang tampil.")}
        </div>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {tampil.map((news) => (
              <NewsCard key={news.id} news={news} />
            ))}
          </div>

          {totalHalaman > 1 && (
            <nav
              aria-label={t("Halaman berita")}
              className="mt-12 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => setPage(halaman - 1)}
                disabled={halaman <= 1}
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
              >
                {t("Sebelumnya")}
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                {t("Halaman {halaman} dari {totalHalaman}", { halaman, totalHalaman })}
              </span>
              <button
                type="button"
                onClick={() => setPage(halaman + 1)}
                disabled={halaman >= totalHalaman}
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
              >
                {t("Berikutnya")}
              </button>
            </nav>
          )}
        </>
      )}
    </PageShell>
  );
};

export default NewsPage;
