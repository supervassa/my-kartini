import React, { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDays, faClock } from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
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

const JadwalWB = () => {
  const { currentUser } = useAuth();
  const paket = currentUser?.paket;
  const [jadwal, setJadwal] = useState([]);
  const [mapel, setMapel] = useState([]);
  const [loading, setLoading] = useState(!!paket);

  // Tanggal yang dipilih di kalender mobile.
  const [terpilih, setTerpilih] = useState(() => new Date());

  useEffect(() => {
    if (!paket) return;
    // Hanya jadwal paket WB ini — bukan seluruh jadwal lembaga.
    const stopJadwal = liveQuery({
      tables: ["schedules"],
      load: () => listRows("schedules", (q) => q.eq("paket", paket)),
      onData: (rows) => {
        setJadwal(rows);
        setLoading(false);
      },
      onError: (err) => {
        console.error(err);
        setLoading(false);
      },
    });
    const stopMapel = liveQuery({
      tables: ["subjects"],
      load: () => listRows("subjects", (q) => q.eq("paket", paket)),
      onData: (rows) => setMapel(rows),
      onError: (err) => console.error(err),
    });
    return () => {
      stopJadwal();
      stopMapel();
    };
  }, [paket]);

  // Kode mapel dilihat dari nama (schedules cuma simpan namaMapel).
  const kodeByNama = useMemo(() => {
    const map = {};
    mapel.forEach((m) => {
      if (m.nama && m.kode) map[m.nama] = m.kode;
    });
    return map;
  }, [mapel]);

  const grouped = useMemo(
    () =>
      HARI_ORDER.map((hari) => ({
        hari,
        items: jadwal
          .filter((j) => j.hari === hari)
          .sort((a, b) => (a.jamMulai || "").localeCompare(b.jamMulai || "")),
      })).filter((g) => g.items.length > 0),
    [jadwal],
  );

  // Jadwal per nama hari, sudah urut jam mulai (untuk kalender & daftar harian).
  const perHari = useMemo(() => {
    const map = Object.fromEntries(HARI_ORDER.map((h) => [h, []]));
    jadwal.forEach((j) => {
      if (map[j.hari]) map[j.hari].push(j);
    });
    Object.values(map).forEach((list) =>
      list.sort((a, b) => (a.jamMulai || "").localeCompare(b.jamMulai || "")),
    );
    return map;
  }, [jadwal]);

  const today = new Date();
  const namaHariTerpilih = HARI_BY_INDEX[terpilih.getDay()];
  const jadwalTerpilih = perHari[namaHariTerpilih] || [];
  const terpilihHariIni = sameDay(terpilih, today);

  const pesanKosong = !paket
    ? "Program paket Anda belum diset. Hubungi admin PKBM KARTINI."
    : loading
      ? "Memuat jadwal..."
      : null;

  return (
    <>
      {/* Desktop: daftar jadwal per hari */}
      <section className="hidden md:block space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Jadwal Pelajaran
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Jadwal kegiatan belajar mingguan untuk {paket || "paket Anda"}.
          </p>
        </div>

        {!paket ? (
          <p className="text-sm text-slate-400">
            Program paket Anda belum diset. Hubungi admin PKBM KARTINI.
          </p>
        ) : loading ? (
          <p className="text-sm text-slate-400">Memuat jadwal...</p>
        ) : grouped.length === 0 ? (
          <p className="text-sm text-slate-400">
            Jadwal untuk {paket} belum tersedia.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {grouped.map((g) => (
              <div
                key={g.hari}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
              >
                <div className="bg-red-600 text-white px-4 py-2.5 font-semibold text-sm">
                  {g.hari}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {g.items.map((item) => (
                    <div key={item.id} className="px-4 py-3">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                        {kodeByNama[item.namaMapel] && (
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {kodeByNama[item.namaMapel]}
                          </span>
                        )}
                        {item.namaMapel}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.jamMulai} - {item.jamSelesai}
                        {item.pengajar ? ` · ${item.pengajar}` : ""}
                      </p>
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
            {terpilihHariIni
              ? "Jadwal Hari Ini"
              : `Jadwal ${namaHariTerpilih}`}
          </h2>
          <span className="text-sm text-slate-400">
            {jadwalTerpilih.length} sesi
          </span>
        </div>

        {pesanKosong ? (
          <p className="text-sm text-slate-400">{pesanKosong}</p>
        ) : jadwalTerpilih.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-10 text-center text-sm text-slate-400">
            <FontAwesomeIcon
              icon={faCalendarDays}
              className="w-6 h-6 mb-3 text-slate-300 dark:text-slate-600"
            />
            <p>Tidak ada kelas pada {namaHariTerpilih}.</p>
          </div>
        ) : (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm px-4 divide-y divide-slate-100 dark:divide-slate-800">
            {jadwalTerpilih.map((item) => (
              <div key={item.id} className="flex items-start gap-3 py-4">
                <span className="mt-0.5 w-10 h-10 shrink-0 rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 flex items-center justify-center">
                  <FontAwesomeIcon icon={faCalendarDays} className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Kelas
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                    {item.namaMapel}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <FontAwesomeIcon icon={faClock} className="w-3 h-3" />
                    {item.jamMulai} - {item.jamSelesai}
                  </p>
                  {item.pengajar && (
                    <p className="mt-0.5 text-xs text-slate-400 truncate">
                      {item.pengajar}
                    </p>
                  )}
                </div>
                {kodeByNama[item.namaMapel] && (
                  <span className="shrink-0 font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {kodeByNama[item.namaMapel]}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};

export default JadwalWB;
