import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBookOpen, faClock } from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../../components/common/NotificationBell";
import StatTile from "../../components/common/StatTile";

const HARI_INDEX = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const sameName = (a, b) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

const DashboardPengajar = () => {
  const { currentUser } = useAuth();
  const displayName = currentUser?.nama || "Pengajar";
  const initials = displayName.trim().charAt(0).toUpperCase() || "P";
  const [jadwal, setJadwal] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return liveQuery({
      tables: ["schedules"],
      load: () => listRows("schedules"),
      onData: (rows) => {
        setJadwal(rows);
        setLoading(false);
      },
      onError: (err) => {
        console.error(err);
        setLoading(false);
      },
    });
  }, []);

  const jadwalSaya = jadwal.filter((j) =>
    sameName(j.pengajar, currentUser?.nama),
  );
  const hariIni = HARI_INDEX[new Date().getDay()];
  const jadwalHariIni = jadwalSaya
    .filter((j) => j.hari === hariIni)
    .sort((a, b) => (a.jamMulai || "").localeCompare(b.jamMulai || ""));
  const mapelDiampu = new Set(
    jadwalSaya.map((j) => (j.namaMapel || "").trim()).filter(Boolean),
  ).size;
  const aktif = currentUser?.status !== false;

  const stats = [
    {
      key: "hari",
      label: "Kelas Hari Ini",
      value: jadwalHariIni.length,
      to: "/pengajar/jadwal",
      bg: "bg-indigo-50 dark:bg-indigo-500/10",
      ink: "text-indigo-500 dark:text-indigo-300",
    },
    {
      key: "total",
      label: "Total Jadwal",
      value: jadwalSaya.length,
      to: "/pengajar/jadwal",
      bg: "bg-sky-50 dark:bg-sky-500/10",
      ink: "text-sky-500 dark:text-sky-300",
    },
    {
      key: "mapel",
      label: "Mapel Diampu",
      value: mapelDiampu,
      to: "/pengajar/jadwal",
      bg: "bg-orange-50 dark:bg-orange-500/10",
      ink: "text-orange-500 dark:text-orange-300",
    },
    {
      key: "status",
      label: "Status Akun",
      value: aktif ? "Aktif" : "Nonaktif",
      to: "/pengajar/profil",
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
      ink: "text-emerald-500 dark:text-emerald-300",
    },
  ];

  return (
    <section className="space-y-6">
      {/* Mobile: sapaan + lonceng */}
      <div className="md:hidden flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 shrink-0 rounded-full bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selamat datang,
            </p>
            <p className="font-bold text-slate-900 dark:text-white truncate">
              {displayName}
            </p>
            {currentUser?.mapelDiampu && (
              <p className="text-xs text-slate-400 truncate">
                {currentUser.mapelDiampu}
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 shadow-sm">
          <NotificationBell basePath="/pengajar" />
        </div>
      </div>

      {/* Desktop: judul halaman */}
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Dashboard Pengajar
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Selamat datang kembali, {displayName}!
        </p>
      </div>

      {/* Ringkasan */}
      <div className="space-y-3">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Ringkasan
        </h2>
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

      {/* Jadwal hari ini */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Jadwal Hari Ini
            </h2>
            <p className="text-xs text-slate-400">{hariIni}</p>
          </div>
          <Link
            to="/pengajar/jadwal"
            className="text-sm font-semibold text-red-600 dark:text-red-400 whitespace-nowrap"
          >
            Lihat semua
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Memuat jadwal...</p>
        ) : jadwalHariIni.length === 0 ? (
          <p className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-10 text-center text-sm text-slate-400">
            Tidak ada jadwal mengajar hari ini.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {jadwalHariIni.map((j) => (
              <article
                key={j.id}
                className="flex items-center gap-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4"
              >
                <span className="w-12 h-12 shrink-0 rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 flex items-center justify-center">
                  <FontAwesomeIcon icon={faBookOpen} className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 dark:text-white leading-snug truncate">
                    {j.namaMapel}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <FontAwesomeIcon icon={faClock} className="w-3 h-3" />
                    {j.jamMulai} - {j.jamSelesai} · {j.paket}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default DashboardPengajar;
