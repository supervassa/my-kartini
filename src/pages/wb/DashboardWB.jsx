import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowUpRightFromSquare,
  faBell,
  faBookOpen,
  faCalendarDays,
  faCamera,
  faCircleQuestion,
  faClockRotateLeft,
  faCreditCard,
  faFileLines,
  faMagnifyingGlass,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
import { useWBPhoto } from "../../hooks/useWBPhoto";
import NotificationBell from "../../components/common/NotificationBell";
import AppTour from "../../components/common/AppTour";
import { idMenu, kunciTour, sudahTour, tandaiTour } from "../../utils/tour";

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

// Warna ikon per fitur. Kelas ditulis lengkap supaya terbaca oleh Tailwind.
const WARNA = {
  indigo: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300",
  sky: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300",
  orange: "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-300",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300",
  violet: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

// Semua fitur WB. Kotak menu dan pencarian memakai daftar ini.
const FITUR = [
  { to: "/wb/jadwal", label: "Jadwal Pelajaran", desc: "Jadwal kelas minggu ini", icon: faCalendarDays, warna: "indigo" },
  { to: "/wb/presensi", label: "Scan Presensi", desc: "Catat kehadiran di PKBM", icon: faCamera, warna: "emerald" },
  { to: "/wb/riwayat-kehadiran", label: "Riwayat Hadir", desc: "Catatan kehadiran Anda", icon: faClockRotateLeft, warna: "orange" },
  { to: "/wb/informasi-studi", label: "Informasi Studi", desc: "Mapel dan program Anda", icon: faBookOpen, warna: "violet" },
  { to: "/wb/tugas", label: "Tugas", desc: "Tugas dan berkas", icon: faFileLines, warna: "sky" },
  { to: "/wb/tagihan", label: "Tagihan", desc: "Status pembayaran", icon: faCreditCard, warna: "rose", badgeBelumLunas: true },
  { to: "/wb/notifikasi", label: "Notifikasi", desc: "Pesan dari sekolah", icon: faBell, warna: "amber" },
  { to: "/wb/profil", label: "Profil Saya", desc: "Data dan foto Anda", icon: faUser, warna: "slate" },
];

// Langkah tur untuk Warga Belajar. Id menu sama dengan data-tour di WBLayout.
const LANGKAH_TUR = [
  {
    ids: ["hero"],
    judul: "Selamat datang!",
    isi: "Di sini Anda melihat ringkasan hari ini: jumlah sesi, kehadiran minggu ini, dan tagihan yang belum lunas.",
  },
  {
    ids: ["menu"],
    judul: "Menu cepat",
    isi: "Semua fitur ada di sini. Ketuk kotak untuk membukanya. Lupa letaknya? Gunakan kolom cari.",
  },
  {
    ids: [idMenu("/wb/jadwal")],
    judul: "Jadwal",
    isi: "Lihat jadwal pelajaran dan kelas Anda.",
  },
  {
    ids: [idMenu("/wb/presensi")],
    judul: "Presensi",
    isi: "Saat hadir di PKBM, ketuk tombol tengah ini untuk scan presensi.",
  },
  {
    ids: [idMenu("/wb/tugas")],
    judul: "Tugas",
    isi: "Lihat tugas dari pengajar dan buka berkasnya di sini.",
  },
  {
    ids: ["nav-lainnya", idMenu("/wb/profil")],
    judul: "Menu lainnya",
    isi: "Profil, tagihan, notifikasi, dan keluar ada di sini.",
  },
];

const KartuKosong = ({ children }) => (
  <p className="rounded-2xl bg-white px-5 py-8 text-center text-sm leading-relaxed text-slate-500 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
    {children}
  </p>
);

const DashboardWB = () => {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid;
  const paket = currentUser?.paket;
  const displayName = currentUser?.nama || "Warga Belajar";
  const initials = displayName.trim().charAt(0).toUpperCase() || "W";
  const photo = useWBPhoto(uid);

  // Tur tampil otomatis sekali per akun. Tombol "Panduan" membukanya lagi.
  const kunci = kunciTour("wb", uid);
  const [turAktif, setTurAktif] = useState(() => !sudahTour(kunci));
  const selesaiTur = useCallback(() => {
    tandaiTour(kunci);
    setTurAktif(false);
  }, [kunci]);

  const [cari, setCari] = useState("");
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
  const mulaiMinggu = ymd(awalMinggu(now));
  const presensiMinggu = presensi.filter(
    (p) => (p.tanggal || "") >= mulaiMinggu && (p.tanggal || "") <= hariIniYmd,
  );
  const jumlahHadir = presensiMinggu.filter((p) => p.status === "Hadir").length;
  const persenHadir = presensiMinggu.length
    ? `${Math.round((jumlahHadir / presensiMinggu.length) * 100)}%`
    : "-";

  const belumLunas = tagihan.filter((t) => t.status !== "LUNAS").length;

  const tugasTerbaru = useMemo(
    () => [...tugas].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)),
    [tugas],
  );

  const ringkasan = [
    { label: "Sesi hari ini", nilai: sesiHariIni, to: "/wb/jadwal" },
    { label: "Hadir minggu ini", nilai: persenHadir, to: "/wb/riwayat-kehadiran" },
    { label: "Belum lunas", nilai: belumLunas, to: "/wb/tagihan" },
  ];

  const kataCari = cari.trim().toLowerCase();
  const menuTampil = FITUR.filter(
    (f) => !kataCari || `${f.label} ${f.desc}`.toLowerCase().includes(kataCari),
  ).map((f) => ({
    ...f,
    badge: f.badgeBelumLunas ? belumLunas : 0,
  }));

  return (
    <section className="space-y-7">
      {/* Sapaan dan ringkasan hari ini */}
      <div
        data-tour="hero"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1f3d] via-[#15336b] to-[#1e40af] p-5 text-white shadow-lg shadow-slate-900/10 md:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 right-12 h-32 w-32 rounded-full bg-red-500/20"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {photo ? (
              <img
                src={photo}
                alt={displayName}
                className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white/40 md:h-14 md:w-14"
              />
            ) : (
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-lg font-bold text-[#0b1f3d] ring-2 ring-white/40 md:h-14 md:w-14">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm text-white/75">Selamat datang kembali</p>
              <p className="truncate text-xl font-bold md:text-2xl">{displayName}</p>
              {paket && (
                <span className="mt-1 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                  {paket}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setTurAktif(true)}
              aria-label="Buka panduan aplikasi"
              className="app-press inline-flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-2.5 text-xs font-semibold text-white hover:bg-white/25 sm:px-3"
            >
              <FontAwesomeIcon icon={faCircleQuestion} className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panduan</span>
            </button>
            <div className="rounded-full bg-white p-1 text-slate-900 shadow-sm">
              <NotificationBell basePath="/wb" />
            </div>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {ringkasan.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              className="app-press rounded-2xl bg-white/10 p-3 hover:bg-white/15"
            >
              <p className="text-xl font-bold leading-none md:text-2xl">{s.nilai}</p>
              <p className="mt-1.5 text-[11px] leading-tight text-white/75">{s.label}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Menu cepat dengan pencarian */}
      <section data-tour="menu" className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Menu cepat</h2>
        <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-red-500/30 dark:border-slate-800 dark:bg-slate-900">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari fitur, misalnya jadwal"
            aria-label="Cari fitur"
            className="w-full bg-transparent text-base text-slate-700 outline-none placeholder:text-slate-400 dark:text-slate-200 md:text-sm"
          />
        </label>

        {menuTampil.length === 0 ? (
          <KartuKosong>
            Fitur "{cari}" tidak ditemukan. Coba kata lain, atau hubungi admin PKBM.
          </KartuKosong>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {menuTampil.map((f) => (
              <Link
                key={f.to}
                to={f.to}
                className="app-press relative flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800"
              >
                <span className={`grid h-12 w-12 place-items-center rounded-2xl ${WARNA[f.warna]}`}>
                  <FontAwesomeIcon icon={f.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold leading-tight text-slate-900 dark:text-white">
                    {f.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">
                    {f.desc}
                  </span>
                </span>
                {f.badge > 0 && (
                  <span className="absolute right-3 top-3 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    {f.badge}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Tugas terbaru */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tugas terbaru</h2>
          <Link
            to="/wb/tugas"
            className="whitespace-nowrap text-sm font-semibold text-red-600 dark:text-red-400"
          >
            Lihat semua
          </Link>
        </div>

        {!paket ? (
          <KartuKosong>Program paket Anda belum diset. Hubungi admin PKBM KARTINI.</KartuKosong>
        ) : tugasTerbaru.length === 0 ? (
          <KartuKosong>Belum ada tugas. Tugas dari pengajar akan muncul di sini.</KartuKosong>
        ) : (
          <ul className="space-y-3">
            {tugasTerbaru.slice(0, 3).map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800"
              >
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${WARNA.sky}`}>
                  <FontAwesomeIcon icon={faFileLines} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold leading-snug text-slate-900 dark:text-white">
                    {t.judul}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {t.mapelNama || "Umum"} · {tglPendek(millis(t.createdAt))}
                  </p>
                </div>
                {t.linkFile ? (
                  <a
                    href={t.linkFile}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="app-press inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white dark:bg-white dark:text-slate-900"
                  >
                    Buka
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="shrink-0 text-xs text-slate-400">Tanpa file</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Mata pelajaran */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Mata pelajaran</h2>
          <Link
            to="/wb/informasi-studi"
            className="whitespace-nowrap text-sm font-semibold text-red-600 dark:text-red-400"
          >
            Lihat semua
          </Link>
        </div>

        {mapel.length === 0 ? (
          <KartuKosong>Belum ada mata pelajaran untuk paket Anda.</KartuKosong>
        ) : (
          <div className="flex flex-wrap gap-2">
            {mapel.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
              >
                <FontAwesomeIcon icon={faBookOpen} className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                {m.nama}
              </span>
            ))}
          </div>
        )}
      </section>

      {turAktif && <AppTour steps={LANGKAH_TUR} onSelesai={selesaiTur} />}
    </section>
  );
};

export default DashboardWB;
