import { useMemo, useState } from "react";
import ProfilLayout from "../../components/guest/ProfilLayout";
import useDaftarStafPublik from "../../hooks/useDaftarStafPublik";
import useI18n from "../../i18n/useI18n";

const inisial = (nama) =>
  nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

const SEMUA = "Semua";

const TenagaPengajarPage = () => {
  const { t } = useI18n();
  const { staf, loading, gagal } = useDaftarStafPublik();
  const [filter, setFilter] = useState(SEMUA);

  const pengajar = useMemo(
    () => staf.filter((s) => s.role === "pengajar"),
    [staf],
  );

  // Daftar mata pelajaran unik dari seluruh pengajar, untuk filter.
  const daftarMapel = useMemo(() => {
    const set = new Set();
    pengajar.forEach((p) => p.mapel.forEach((m) => set.add(m)));
    return [...set].sort();
  }, [pengajar]);

  const tampil =
    filter === SEMUA
      ? pengajar
      : pengajar.filter((p) => p.mapel.includes(filter));

  return (
    <ProfilLayout
      title={t("Tenaga Pengajar")}
      desc={t(
        "Pengajar yang mendampingi warga belajar dalam setiap mata pelajaran.",
      )}
    >
      <div className="mb-12 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 pb-8 dark:border-slate-800">
        <p className="text-4xl font-extrabold text-[#0b1f3d] dark:text-white">
          {loading ? "…" : pengajar.length}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t("tenaga pengajar aktif")}
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : gagal ? (
        <p className="rounded-xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
          {t("Data belum dapat dimuat. Silakan coba lagi beberapa saat lagi.")}
        </p>
      ) : pengajar.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t("Data pengajar sedang disiapkan.")}
        </p>
      ) : (
        <>
          {daftarMapel.length > 0 && (
            <div className="mb-8 flex flex-wrap gap-2">
              {[SEMUA, ...daftarMapel].map((m) => {
                const aktif = filter === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFilter(m)}
                    aria-pressed={aktif}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      aktif
                        ? "bg-[#0b1f3d] text-white"
                        : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
                    }`}
                  >
                    {m === SEMUA ? t("Semua") : m}
                  </button>
                );
              })}
            </div>
          )}

          {tampil.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("Belum ada pengajar untuk mata pelajaran ini.")}
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tampil.map((p) => (
                <li
                  key={p.nama}
                  className="flex items-start gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#0b1f3d] text-sm font-bold text-white">
                    {inisial(p.nama)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {p.nama}
                    </p>
                    {p.mapel.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {p.mapel.map((m) => (
                          <span
                            key={m}
                            className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-red-700 dark:bg-red-500/10 dark:text-red-300"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {t("Pengajar")}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </ProfilLayout>
  );
};

export default TenagaPengajarPage;
