import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowUpRightFromSquare,
  faBookOpen,
  faCalendarDays,
  faChevronDown,
  faEllipsisVertical,
} from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
import { useWBPhoto } from "../../hooks/useWBPhoto";
import NotificationBell from "../../components/common/NotificationBell";
import StatTile from "../../components/common/StatTile";

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const millis = (ts) =>
  ts?.toMillis?.() ?? (typeof ts?.seconds === "number" ? ts.seconds * 1000 : 0);
const tglPendek = (ms) =>
  ms
    ? new Date(ms).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "-";

// Senin sebagai awal minggu.
const awalMinggu = (d) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};

const pillClass = (aktif) =>
  `shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
    aktif
      ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-slate-900"
      : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
  }`;

const DashboardWB = () => {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid;
  const paket = currentUser?.paket;
  const displayName = currentUser?.nama || "Warga Belajar";
  const initials = displayName.trim().charAt(0).toUpperCase() || "W";
  const photo = useWBPhoto(uid);

  const [periode, setPeriode] = useState("minggu"); // "minggu" | "bulan"
  const [tab, setTab] = useState("tugas"); // "tugas" | "mapel"
  const [menuTugas, setMenuTugas] = useState(null);
  const [presensi, setPresensi] = useState([]);
  const [tagihan, setTagihan] = useState([]);
  const [tugas, setTugas] = useState([]);
  const [mapel, setMapel] = useState([]);
  const [jadwal, setJadwal] = useState([]);

  useEffect(() => {
    if (!uid) return undefined;
    const stopPresensi = liveQuery({
      tables: ["presensi"],
      load: () => listRows("presensi", (q) => q.eq("wb_id", uid)),
      onData: (rows) => setPresensi(rows),
      onError: (err) => console.error(err),
    });
    const stopTagihan = liveQuery({
      tables: ["invoices"],
      load: () => listRows("invoices", (q) => q.eq("wb_id", uid)),
      onData: (rows) => setTagihan(rows),
      onError: (err) => console.error(err),
    });
    return () => {
      stopPresensi();
      stopTagihan();
    };
  }, [uid]);

  useEffect(() => {
    if (!paket) return undefined;
    const stopTugas = liveQuery({
      tables: ["tugas"],
      load: () => listRows("tugas", (q) => q.eq("paket", paket)),
      onData: (rows) => setTugas(rows),
      onError: (err) => console.error(err),
    });
    const stopMapel = liveQuery({
      tables: ["subjects"],
      load: () => listRows("subjects", (q) => q.eq("paket", paket)),
      onData: (rows) => setMapel(rows),
      onError: (err) => console.error(err),
    });
    const stopJadwal = liveQuery({
      tables: ["schedules"],
      load: () => listRows("schedules", (q) => q.eq("paket", paket)),
      onData: (rows) => setJadwal(rows),
      onError: (err) => console.error(err),
    });
    return () => {
      stopTugas();
      stopMapel();
      stopJadwal();
    };
  }, [paket]);

  const now = new Date();
  const hariIni = HARI[now.getDay()];
  const sesiHariIni = jadwal.filter((j) => j.hari === hariIni).length;

  const hariIniYmd = ymd(now);
  const mulaiPeriode =
    periode === "bulan"
      ? `${hariIniYmd.slice(0, 7)}-01`
      : ymd(awalMinggu(now));
  const presensiPeriode = presensi.filter(
    (p) => (p.tanggal || "") >= mulaiPeriode && (p.tanggal || "") <= hariIniYmd,
  );
  const jumlahHadir = presensiPeriode.filter((p) => p.status === "Hadir").length;
  const persenHadir = presensiPeriode.length
    ? `${Math.round((jumlahHadir / presensiPeriode.length) * 100)}%`
    : "-";

  const belumLunas = tagihan.filter((t) => t.status !== "LUNAS").length;

  const tugasTerbaru = useMemo(
    () => [...tugas].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)),
    [tugas],
  );

  const mapelRingkas = useMemo(
    () =>
      mapel.map((m) => ({
        ...m,
        jumlahTugas: tugas.filter((t) => t.mapelNama === m.nama).length,
        sesiMingguan: jadwal.filter((j) => j.namaMapel === m.nama).length,
      })),
    [mapel, tugas, jadwal],
  );

  const stats = [
    {
      key: "hari",
      label: "Hari Ini",
      value: sesiHariIni,
      to: "/wb/jadwal",
      bg: "bg-indigo-50 dark:bg-indigo-500/10",
      ink: "text-indigo-500 dark:text-indigo-300",
    },
    {
      key: "hadir",
      label: "Kehadiran",
      value: persenHadir,
      to: "/wb/riwayat-kehadiran",
      bg: "bg-orange-50 dark:bg-orange-500/10",
      ink: "text-orange-500 dark:text-orange-300",
    },
    {
      key: "tugas",
      label: "Tugas",
      value: tugas.length,
      to: "/wb/tugas",
      bg: "bg-sky-50 dark:bg-sky-500/10",
      ink: "text-sky-500 dark:text-sky-300",
    },
    {
      key: "tagihan",
      label: "Belum Lunas",
      value: belumLunas,
      to: "/wb/tagihan",
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
      ink: "text-emerald-500 dark:text-emerald-300",
    },
  ];

  return (
    <section className="space-y-6">
      {/* Mobile: sapaan + lonceng */}
      <div className="md:hidden flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {photo ? (
            <img
              src={photo}
              alt={displayName}
              className="w-12 h-12 shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-slate-900 shadow"
            />
          ) : (
            <div className="w-12 h-12 shrink-0 rounded-full bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selamat datang,
            </p>
            <p className="font-bold text-slate-900 dark:text-white truncate">
              {displayName}
            </p>
            {paket && (
              <p className="text-xs text-slate-400 truncate">{paket}</p>
            )}
          </div>
        </div>
        <div className="shrink-0 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 shadow-sm">
          <NotificationBell basePath="/wb" />
        </div>
      </div>

      {/* Desktop: judul halaman */}
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Dashboard Warga Belajar
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Selamat datang kembali, {displayName}!
        </p>
      </div>

      {/* Ringkasan */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Ringkasan
          </h2>
          <div className="relative">
            <select
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              aria-label="Periode kehadiran"
              className="appearance-none rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-4 pr-9 py-2 text-base md:text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500/30"
            >
              <option value="minggu">Minggu ini</option>
              <option value="bulan">Bulan ini</option>
            </select>
            <FontAwesomeIcon
              icon={faChevronDown}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((s, i) => (
            <StatTile
              key={s.key}
              to={s.to}
              label={s.label}
              value={s.value}
              bg={s.bg}
              ink={s.ink}
              pola={i}
            />
          ))}
        </div>
      </div>

      {/* Tugas & Mapel */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {tab === "tugas" ? "Tugas Terbaru" : "Mata Pelajaran"}
          </h2>
          <Link
            to={tab === "tugas" ? "/wb/tugas" : "/wb/informasi-studi"}
            className="text-sm font-semibold text-red-600 dark:text-red-400 whitespace-nowrap"
          >
            Lihat semua
          </Link>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => setTab("tugas")}
            className={pillClass(tab === "tugas")}
          >
            Tugas ({tugasTerbaru.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("mapel")}
            className={pillClass(tab === "mapel")}
          >
            Mapel ({mapelRingkas.length})
          </button>
        </div>

        {!paket ? (
          <p className="text-sm text-slate-400">
            Program paket Anda belum diset. Hubungi admin PKBM KARTINI.
          </p>
        ) : tab === "tugas" ? (
          tugasTerbaru.length === 0 ? (
            <p className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-10 text-center text-sm text-slate-400">
              Belum ada tugas.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {tugasTerbaru.slice(0, 4).map((t) => (
                <article
                  key={t.id}
                  className="relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <FontAwesomeIcon icon={faCalendarDays} className="w-3 h-3" />
                      {tglPendek(millis(t.createdAt))}
                    </span>
                    <button
                      type="button"
                      aria-label="Menu tugas"
                      aria-expanded={menuTugas === t.id}
                      onClick={() =>
                        setMenuTugas(menuTugas === t.id ? null : t.id)
                      }
                      className="app-press w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <FontAwesomeIcon
                        icon={faEllipsisVertical}
                        className="w-4 h-4"
                      />
                    </button>
                  </div>

                  {menuTugas === t.id && (
                    <div className="absolute right-4 top-14 z-10 w-44 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1.5">
                      {t.linkFile ? (
                        <a
                          href={t.linkFile}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setMenuTugas(null)}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <FontAwesomeIcon
                            icon={faArrowUpRightFromSquare}
                            className="w-3.5 h-3.5 text-red-600"
                          />
                          Buka File
                        </a>
                      ) : (
                        <p className="px-3 py-2 text-sm text-slate-400">
                          Tidak ada file
                        </p>
                      )}
                    </div>
                  )}

                  <p className="mt-4 text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {t.judul}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      {t.mapelNama || "Lainnya"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${t.linkFile ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"}`}
                      />
                      {t.linkFile ? "Ada file" : "Tanpa file"}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : mapelRingkas.length === 0 ? (
          <p className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-10 text-center text-sm text-slate-400">
            Belum ada mata pelajaran.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {mapelRingkas.map((m) => (
              <article
                key={m.id}
                className="flex items-start gap-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4"
              >
                <span className="w-12 h-12 shrink-0 rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 flex items-center justify-center">
                  <FontAwesomeIcon icon={faBookOpen} className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-white leading-snug">
                      {m.nama}
                    </p>
                    {m.kode && (
                      <span className="shrink-0 font-mono text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {m.kode}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      Tugas: {m.jumlahTugas}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Sesi/minggu: {m.sesiMingguan}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default DashboardWB;
