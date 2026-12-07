import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCalendarDays,
  faChalkboardUser,
  faCircleQuestion,
  faClock,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../../components/common/NotificationBell";
import AppTour from "../../components/common/AppTour";
import { idMenu, kunciTour, sudahTour, tandaiTour } from "../../utils/tour";

const HARI_INDEX = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const pad = (n) => String(n).padStart(2, "0");

const sameName = (a, b) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

// Warna ikon per fitur. Kelas ditulis lengkap supaya terbaca oleh Tailwind.
const WARNA = {
  indigo: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const FITUR = [
  { to: "/pengajar/jadwal", label: "Jadwal Mengajar", desc: "Kelas dan jam mengajar", icon: faChalkboardUser, warna: "indigo" },
  { to: "/pengajar/notifikasi", label: "Notifikasi", desc: "Pesan dari admin", icon: faBell, warna: "amber" },
  { to: "/pengajar/profil", label: "Profil Saya", desc: "Data dan akun Anda", icon: faUser, warna: "slate" },
];

// Langkah tur untuk Pengajar. Id menu sama dengan data-tour di PengajarLayout.
const LANGKAH_TUR = [
  {
    ids: ["hero"],
    judul: "Selamat datang!",
    isi: "Di sini Anda melihat kelas hari ini dan jumlah jadwal mengajar Anda.",
  },
  {
    ids: ["menu"],
    judul: "Menu cepat",
    isi: "Buka jadwal mengajar, notifikasi, dan profil Anda dari sini.",
  },
  {
    ids: [idMenu("/pengajar/jadwal")],
    judul: "Jadwal Mengajar",
    isi: "Lihat seluruh kelas yang Anda ampu, lengkap dengan jamnya.",
  },
  {
    ids: [idMenu("/pengajar/notifikasi")],
    judul: "Notifikasi",
    isi: "Pesan dan pemberitahuan dari admin PKBM KARTINI.",
  },
  {
    ids: [idMenu("/pengajar/profil"), "nav-lainnya"],
    judul: "Profil",
    isi: "Perbarui data profil Anda. Untuk keluar dari akun, gunakan tombol keluar.",
  },
];

// Status kelas berdasarkan jam sekarang (format HH:MM).
const statusKelas = (j, sekarang) => {
  if (!j.jamMulai) return null;
  if (j.jamSelesai && sekarang >= j.jamMulai && sekarang < j.jamSelesai) {
    return {
      label: "Sedang berlangsung",
      kelas: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
      titik: "bg-emerald-500",
    };
  }
  if (sekarang < j.jamMulai) {
    return {
      label: "Akan datang",
      kelas: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
      titik: "bg-sky-500",
    };
  }
  return {
    label: "Selesai",
    kelas: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
    titik: "bg-slate-300 dark:bg-slate-600",
  };
};

const KartuKosong = ({ children }) => (
  <p className="rounded-2xl bg-white px-5 py-8 text-center text-sm leading-relaxed text-slate-500 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
    {children}
  </p>
);

const DashboardPengajar = () => {
  const { currentUser } = useAuth();
  const displayName = currentUser?.nama || "Pengajar";
  const initials = displayName.trim().charAt(0).toUpperCase() || "P";

  // Tur tampil otomatis sekali per akun. Tombol "Panduan" membukanya lagi.
  const kunci = kunciTour("pengajar", currentUser?.uid);
  const [turAktif, setTurAktif] = useState(() => !sudahTour(kunci));
  const selesaiTur = useCallback(() => {
    tandaiTour(kunci);
    setTurAktif(false);
  }, [kunci]);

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

  const now = new Date();
  const sekarang = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const jadwalSaya = jadwal.filter((j) => sameName(j.pengajar, currentUser?.nama));
  const hariIni = HARI_INDEX[now.getDay()];
  const jadwalHariIni = jadwalSaya
    .filter((j) => j.hari === hariIni)
    .sort((a, b) => (a.jamMulai || "").localeCompare(b.jamMulai || ""));
  const mapelDiampu = new Set(
    jadwalSaya.map((j) => (j.namaMapel || "").trim()).filter(Boolean),
  ).size;

  const ringkasan = [
    { label: "Kelas hari ini", nilai: jadwalHariIni.length },
    { label: "Total jadwal", nilai: jadwalSaya.length },
    { label: "Mapel diampu", nilai: mapelDiampu },
  ];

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
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-lg font-bold text-[#0b1f3d] ring-2 ring-white/40 md:h-14 md:w-14">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm text-white/75">Selamat datang kembali</p>
              <p className="truncate text-xl font-bold md:text-2xl">{displayName}</p>
              {currentUser?.mapelDiampu && (
                <span className="mt-1 inline-block max-w-full truncate rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                  {currentUser.mapelDiampu}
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
              <NotificationBell basePath="/pengajar" />
            </div>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {ringkasan.map((s) => (
            <Link
              key={s.label}
              to="/pengajar/jadwal"
              className="app-press rounded-2xl bg-white/10 p-3 hover:bg-white/15"
            >
              <p className="text-xl font-bold leading-none md:text-2xl">{s.nilai}</p>
              <p className="mt-1.5 text-[11px] leading-tight text-white/75">{s.label}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Menu cepat */}
      <section data-tour="menu" className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Menu cepat</h2>
        <div className="grid grid-cols-3 gap-3">
          {FITUR.map((f) => (
            <Link
              key={f.to}
              to={f.to}
              className="app-press flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800"
            >
              <span className={`grid h-12 w-12 place-items-center rounded-2xl ${WARNA[f.warna]}`}>
                <FontAwesomeIcon icon={f.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-tight text-slate-900 dark:text-white">
                  {f.label}
                </span>
                <span className="mt-0.5 hidden text-xs leading-snug text-slate-500 dark:text-slate-400 sm:block">
                  {f.desc}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Kelas hari ini: tampilan jadwal bertahap */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Kelas hari ini</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hariIni}, pukul {sekarang}
            </p>
          </div>
          <Link
            to="/pengajar/jadwal"
            className="whitespace-nowrap text-sm font-semibold text-red-600 dark:text-red-400"
          >
            Lihat semua
          </Link>
        </div>

        {loading ? (
          <KartuKosong>Memuat jadwal...</KartuKosong>
        ) : jadwalHariIni.length === 0 ? (
          <KartuKosong>
            <FontAwesomeIcon icon={faCalendarDays} className="mb-2 block h-6 w-6 text-slate-300 dark:text-slate-600 mx-auto" />
            Tidak ada kelas mengajar hari ini.
          </KartuKosong>
        ) : (
          <ol className="space-y-0">
            {jadwalHariIni.map((j, i) => {
              const status = statusKelas(j, sekarang);
              const terakhir = i === jadwalHariIni.length - 1;
              return (
                <li key={j.id} className="flex gap-3">
                  <div className="w-14 shrink-0 pt-4 text-right">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{j.jamMulai || "-"}</p>
                    <p className="text-[11px] text-slate-400">{j.jamSelesai || ""}</p>
                  </div>
                  <div className="flex flex-col items-center">
                    <span
                      className={`mt-5 h-3 w-3 shrink-0 rounded-full ring-4 ring-slate-50 dark:ring-slate-950 ${status?.titik || "bg-slate-300"}`}
                    />
                    {!terakhir && <span className="w-px flex-1 bg-slate-200 dark:bg-slate-700" />}
                  </div>
                  <div className={`min-w-0 flex-1 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800 ${terakhir ? "" : "mb-3"}`}>
                    {status && (
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${status.kelas}`}>
                        {status.label}
                      </span>
                    )}
                    <p className={`${status ? "mt-2" : ""} font-bold leading-snug text-slate-900 dark:text-white`}>
                      {j.namaMapel}
                    </p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <FontAwesomeIcon icon={faClock} className="h-3 w-3" />
                      {j.jamMulai} - {j.jamSelesai}
                      {j.paket ? ` · ${j.paket}` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {turAktif && <AppTour steps={LANGKAH_TUR} onSelesai={selesaiTur} />}
    </section>
  );
};

export default DashboardPengajar;
