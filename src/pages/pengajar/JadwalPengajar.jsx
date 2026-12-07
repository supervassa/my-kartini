import { useEffect, useMemo, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarDays,
  faChevronRight,
  faCircleCheck,
  faClock,
  faPlay,
  faStop,
  faUsers,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
import {
  startClassSession,
  stopClassSession,
  finalizeAbsentees,
} from "../../services/pengajarServices";
import { normalizeWBStatus } from "../../services/adminServices";
import CaptureAttendanceModal from "../../components/common/CaptureAttendanceModal";
import KalenderJadwal from "../../components/common/KalenderJadwal";
import { HARI_BY_INDEX, sameDay } from "../../utils/kalender";

const HARI_ORDER = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];
const todayISO = () => new Date().toISOString().slice(0, 10);

const sameName = (a, b) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

const formatCountdown = (totalSeconds) => {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
};

const JadwalPengajar = () => {
  const { currentUser } = useAuth();
  const [jadwal, setJadwal] = useState([]);
  const [sessionsToday, setSessionsToday] = useState([]);
  const [wbList, setWbList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSchedule, setActiveSchedule] = useState(null); // jadwal yang sedang dibuka modal Mulai Mengajar
  const [starting, setStarting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [detailItem, setDetailItem] = useState(null); // jadwal yang sedang dibuka modal roster
  const [checkedInIds, setCheckedInIds] = useState(new Set());
  const [checkedInSessionId, setCheckedInSessionId] = useState(null); // sessionId yang benar2 direpresentasikan checkedInIds saat ini
  const [stopping, setStopping] = useState(false);
  const [terpilih, setTerpilih] = useState(() => new Date()); // tanggal di kalender mobile
  const finalizeAttempted = useRef(new Set());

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

  useEffect(() => {
    return liveQuery({
      tables: ["class_sessions"],
      load: () =>
        listRows("class_sessions", (q) => q.eq("tanggal", todayISO())),
      onData: setSessionsToday,
      onError: (err) => console.error(err),
    });
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    // RLS users hanya membolehkan pengajar membaca baris role 'wb' (lihat users_select).
    return liveQuery({
      tables: ["users"],
      load: () => listRows("users", (q) => q.eq("role", "wb")),
      onData: setWbList,
      onError: (err) => console.error(err),
    });
  }, []);

  // Roster kehadiran: siapa dari WB paket ini yang sudah presensi di sesi hari ini.
  // checkedInSessionId menandai sesi mana yang benar2 direpresentasikan checkedInIds,
  // supaya saat pindah jadwal tanpa sesi (atau sesi berbeda) tidak sempat nampilin data basi.
  useEffect(() => {
    if (!detailItem) return;
    const session = sessionsToday.find((s) => s.scheduleId === detailItem.id);
    // RLS presensi: pengajar hanya boleh baca presensi sesi yang DIA mulai sendiri
    // (is_pengajar_of_session). Sesi milik pengajar lain di-skip, tidak diminta.
    if (!session || session.pengajarId !== currentUser.uid) return;
    return liveQuery({
      tables: ["presensi"],
      load: () => listRows("presensi", (q) => q.eq("session_id", session.id)),
      onData: (rows) => {
        setCheckedInSessionId(session.id);
        setCheckedInIds(new Set(rows.map((r) => r.wbId)));
      },
      onError: (err) => console.error(err),
    });
  }, [detailItem, sessionsToday, currentUser]);

  // Finalisasi otomatis: begitu sesi berakhir (distop atau durasi habis) sambil pengajar
  // masih di halaman ini, WB yang belum presensi langsung ditandai Alpa. finalizeAttempted
  // (ref, bukan state) mencegah percobaan berulang tiap detik selagi request pertama diproses;
  // guard class_sessions di database (finalized_at cuma boleh sekali) jadi pengaman terakhir kalau tetap balapan.
  useEffect(() => {
    sessionsToday.forEach((session) => {
      if (session.finalizedAt || session.pengajarId !== currentUser.uid) return;
      if (finalizeAttempted.current.has(session.id)) return;
      const startedMs =
        session.startedAt?.toMillis?.() ?? session.startedAt?.seconds * 1000;
      if (!startedMs) return;
      const ended =
        !!session.stoppedAt || now >= startedMs + session.durasiMenit * 60000;
      if (!ended) return;

      finalizeAttempted.current.add(session.id);
      const roster = wbList.filter(
        (wb) =>
          wb.paket === session.paket &&
          normalizeWBStatus(wb.status) === "AKTIF",
      );
      finalizeAbsentees(session, roster, currentUser).catch(() => {
        finalizeAttempted.current.delete(session.id); // coba lagi di tick berikutnya
      });
    });
  }, [sessionsToday, now, wbList, currentUser]);

  const jadwalSaya = useMemo(
    () => jadwal.filter((j) => sameName(j.pengajar, currentUser?.nama)),
    [jadwal, currentUser?.nama],
  );
  const grouped = useMemo(
    () =>
      HARI_ORDER.map((hari) => ({
        hari,
        items: jadwalSaya
          .filter((j) => j.hari === hari)
          .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai)),
      })).filter((g) => g.items.length > 0),
    [jadwalSaya],
  );

  // Jadwal per nama hari, sudah urut jam mulai (untuk kalender & daftar harian mobile).
  const perHari = useMemo(() => {
    const map = {};
    jadwalSaya.forEach((j) => {
      if (!map[j.hari]) map[j.hari] = [];
      map[j.hari].push(j);
    });
    Object.values(map).forEach((list) =>
      list.sort((a, b) => (a.jamMulai || "").localeCompare(b.jamMulai || "")),
    );
    return map;
  }, [jadwalSaya]);

  const today = new Date();
  const hariIni = HARI_BY_INDEX[today.getDay()];
  const hariTerpilih = HARI_BY_INDEX[terpilih.getDay()];
  const jadwalTerpilih = perHari[hariTerpilih] || [];
  const terpilihHariIni = sameDay(terpilih, today);

  const sessionFor = (scheduleId) =>
    sessionsToday.find((s) => s.scheduleId === scheduleId);
  const rosterFor = (item) =>
    wbList.filter(
      (wb) =>
        wb.paket === item.paket && normalizeWBStatus(wb.status) === "AKTIF",
    );

  // Modal kehadiran: denah kursi berisi semua WB paket. Yang sudah presensi di depan,
  // sisanya menyusul; di dalam tiap kelompok diurutkan nama. Urutan ikut berubah otomatis
  // saat WB baru presensi (checkedInIds ikut liveQuery).
  // Hadir hanya dihitung kalau checkedInIds memang milik sesi yang sedang dibuka.
  const sesiDetail = detailItem ? sessionFor(detailItem.id) : null;
  const sudahHadir = (wb) =>
    !!sesiDetail &&
    checkedInSessionId === sesiDetail.id &&
    checkedInIds.has(wb.id);
  const rosterDetail = detailItem
    ? [...rosterFor(detailItem)].sort(
        (a, b) =>
          Number(sudahHadir(b)) - Number(sudahHadir(a)) ||
          (a.nama || "").localeCompare(b.nama || "", "id", {
            sensitivity: "base",
          }),
      )
    : [];
  const jumlahHadir = rosterDetail.filter(sudahHadir).length;

  // Tombol kehadiran dibuat seperti tombol penuh (bukan teks biasa) supaya jelas bisa di-tap.
  const renderRosterButton = (item) => (
    <button
      type="button"
      onClick={() => setDetailItem(item)}
      className="mt-2.5 w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-500/40 dark:hover:bg-red-500/10 dark:hover:text-red-400 transition-colors"
    >
      <span className="flex items-center gap-2">
        <FontAwesomeIcon icon={faUsers} className="w-3.5 h-3.5" />
        Lihat kehadiran WB
      </span>
      <span className="flex items-center gap-2">
        <span className="rounded-full bg-white dark:bg-slate-700 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-100 shadow-sm tabular-nums">
          {rosterFor(item).length} WB
        </span>
        <FontAwesomeIcon icon={faChevronRight} className="w-3 h-3 text-slate-400" />
      </span>
    </button>
  );

  const remainingSeconds = (session) => {
    if (session.stoppedAt) return 0;
    const startedMs =
      session.startedAt?.toMillis?.() ?? session.startedAt?.seconds * 1000;
    if (!startedMs) return null; // serverTimestamp belum resolve di cache lokal
    const expiresMs = startedMs + session.durasiMenit * 60000;
    return Math.max(0, Math.floor((expiresMs - now) / 1000));
  };

  const handleStart = async ({ fotoBase64, lokasi }) => {
    setStarting(true);
    try {
      await startClassSession(activeSchedule, todayISO(), currentUser, {
        fotoBase64,
        lokasi,
      });
      setActiveSchedule(null);
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async (session) => {
    if (
      !confirm(
        `Hentikan sesi "${session.namaMapel}" sekarang? Kehadiran akan langsung dicatat.`,
      )
    )
      return;
    setStopping(true);
    try {
      await stopClassSession(session, currentUser);
    } finally {
      setStopping(false);
    }
  };

  const renderAction = (item) => {
    const session = sessionFor(item.id);
    if (!session) {
      if (item.hari !== hariIni) {
        return (
          <p className="mt-2 text-xs text-slate-400">
            Jadwal untuk hari {item.hari} — belum bisa dimulai hari ini.
          </p>
        );
      }
      return (
        <button
          type="button"
          onClick={() => setActiveSchedule(item)}
          className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg"
        >
          <FontAwesomeIcon icon={faPlay} className="w-3 h-3" />
          Mulai Mengajar
        </button>
      );
    }
    if (session.finalizedAt) {
      return (
        <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-500 dark:text-slate-400">
          <FontAwesomeIcon icon={faCircleCheck} className="w-3 h-3" />
          Sesi selesai · kehadiran tercatat
        </div>
      );
    }
    const remaining = remainingSeconds(session);
    if (remaining === null) {
      return <p className="mt-2 text-xs text-slate-400">Memulai sesi…</p>;
    }
    if (remaining <= 0) {
      return <p className="mt-2 text-xs text-slate-400">Menyelesaikan sesi…</p>;
    }
    return (
      <div className="mt-2 space-y-2">
        <div className="px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg text-center">
          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">
            Sesi Berlangsung
          </p>
          <p className="text-lg font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
            {formatCountdown(remaining)}
          </p>
        </div>
        <button
          type="button"
          disabled={stopping}
          onClick={() => handleStop(session)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-60"
        >
          <FontAwesomeIcon icon={faStop} className="w-3 h-3" />
          Stop
        </button>
      </div>
    );
  };

  return (
    <>
      {/* Desktop: jadwal dikelompokkan per hari */}
      <section className="hidden md:block space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Jadwal Mengajar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tap <span className="font-semibold">Mulai Mengajar</span> pada jadwal
            hari ini untuk membuka presensi WB.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Memuat jadwal...</p>
        ) : grouped.length === 0 ? (
          <p className="text-sm text-slate-400">
            Belum ada jadwal mengajar untuk Anda. Hubungi admin jika ini keliru.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {grouped.map((g) => (
              <div
                key={g.hari}
                className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm overflow-hidden ${g.hari === hariIni ? "border-red-300 dark:border-red-500/40" : "border-slate-200 dark:border-slate-800"}`}
              >
                <div
                  className={`px-4 py-2.5 font-semibold text-sm text-white ${g.hari === hariIni ? "bg-red-600" : "bg-slate-700"}`}
                >
                  {g.hari}
                  {g.hari === hariIni ? " · Hari Ini" : ""}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {g.items.map((item) => (
                    <div key={item.id} className="px-4 py-3">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                        {item.namaMapel}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.jamMulai} - {item.jamSelesai} · {item.paket}
                      </p>
                      {renderRosterButton(item)}
                      {renderAction(item)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mobile: kalender + jadwal hari terpilih */}
      <section className="md:hidden space-y-5">
        <KalenderJadwal
          terpilih={terpilih}
          onPilih={setTerpilih}
          adaJadwalPada={(tgl) =>
            perHari[HARI_BY_INDEX[tgl.getDay()]]?.length > 0
          }
        />

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {terpilihHariIni ? "Jadwal Hari Ini" : `Jadwal ${hariTerpilih}`}
          </h2>
          <span className="text-sm text-slate-400">
            {jadwalTerpilih.length} sesi
          </span>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Memuat jadwal...</p>
        ) : jadwalTerpilih.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-10 text-center text-sm text-slate-400">
            <FontAwesomeIcon
              icon={faCalendarDays}
              className="w-6 h-6 mb-3 text-slate-300 dark:text-slate-600"
            />
            <p>Tidak ada kelas pada {hariTerpilih}.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {jadwalTerpilih.map((item) => (
              <article
                key={item.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 shrink-0 rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 flex items-center justify-center">
                    <FontAwesomeIcon icon={faCalendarDays} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <FontAwesomeIcon icon={faClock} className="w-3 h-3" />
                      {item.jamMulai} - {item.jamSelesai}
                    </p>
                    <p className="font-bold text-slate-900 dark:text-white leading-snug">
                      {item.namaMapel}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.paket}
                    </p>
                  </div>
                </div>
                {renderRosterButton(item)}
                {renderAction(item)}
              </article>
            ))}
          </div>
        )}
      </section>

      {activeSchedule && (
        <CaptureAttendanceModal
          title="Mulai Mengajar"
          subtitle={`${activeSchedule.namaMapel} · ${activeSchedule.jamMulai} - ${activeSchedule.jamSelesai}`}
          watermarkLabel={currentUser?.nama}
          onCancel={() => !starting && setActiveSchedule(null)}
          onSubmit={handleStart}
        />
      )}

      {detailItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-white dark:bg-slate-900">
          {/* Header menempel di atas saat daftar WB digulir. */}
          <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
            <div className="mx-auto flex max-w-2xl items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {detailItem.namaMapel}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {detailItem.paket} · {detailItem.hari} {detailItem.jamMulai}-
                  {detailItem.jamSelesai}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Tutup"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <FontAwesomeIcon icon={faXmark} className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-2xl space-y-5 px-5 pb-10 pt-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2.5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  Hadir
                </p>
                <p className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {jumlahHadir}
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Tidak hadir
                </p>
                <p className="text-2xl font-bold tabular-nums text-slate-700 dark:text-slate-200">
                  {rosterDetail.length - jumlahHadir}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-emerald-500" />
                Sudah presensi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-slate-300 dark:bg-slate-600" />
                Belum presensi
              </span>
            </div>

            {!sessionFor(detailItem.id) && (
              <p className="text-xs text-amber-600">
                Sesi belum dimulai hari ini — semua WB masih berstatus belum
                presensi.
              </p>
            )}

            {rosterDetail.length === 0 ? (
              <p className="rounded-xl border border-slate-100 dark:border-slate-800 px-4 py-6 text-center text-sm text-slate-400">
                Belum ada WB aktif di paket ini.
              </p>
            ) : (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 p-3">
                <div className="mx-auto mb-3 w-2/3 rounded-b-xl bg-slate-200 dark:bg-slate-700 py-1 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-300">
                  Depan kelas
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {rosterDetail.map((wb) => {
                    const hadir = sudahHadir(wb);
                    return (
                      <div
                        key={wb.id}
                        title={wb.nama}
                        className={`flex min-h-[3.25rem] items-center justify-center rounded-xl border px-1.5 py-2 text-center text-[11px] font-semibold leading-tight transition-colors ${
                          hadir
                            ? "border-emerald-600 bg-emerald-500 text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.15)]"
                            : "border-slate-300 bg-slate-200 text-slate-500 shadow-[inset_0_-3px_0_rgba(0,0,0,0.06)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <span className="line-clamp-2 break-words">
                          {wb.nama}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        </div>
      )}
    </>
  );
};

export default JadwalPengajar;
