import React, { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarDays,
  faChevronLeft,
  faChevronRight,
  faClock,
} from "@fortawesome/free-solid-svg-icons";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";

const HARI_ORDER = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

// Indeks sesuai Date.getDay(): Minggu = 0.
const HARI_BY_INDEX = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];
const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const HURUF_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const JadwalWB = () => {
  const { currentUser } = useAuth();
  const paket = currentUser?.paket;
  const [jadwal, setJadwal] = useState([]);
  const [mapel, setMapel] = useState([]);
  const [loading, setLoading] = useState(!!paket);

  // Kalender mobile: bulan yang ditampilkan dan tanggal yang dipilih.
  const [bulan, setBulan] = useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [terpilih, setTerpilih] = useState(() => new Date());

  useEffect(() => {
    if (!paket) return;
    // Hanya jadwal paket WB ini — bukan seluruh jadwal lembaga.
    const stopJadwal = onSnapshot(
      query(collection(db, "schedules"), where("paket", "==", paket)),
      (snapshot) => {
        setJadwal(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
    );
    const stopMapel = onSnapshot(
      query(collection(db, "subjects"), where("paket", "==", paket)),
      (snapshot) => {
        setMapel(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
    );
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
  const jumlahHari = new Date(
    bulan.getFullYear(),
    bulan.getMonth() + 1,
    0,
  ).getDate();
  const sel = [
    ...Array(bulan.getDay()).fill(null),
    ...Array.from(
      { length: jumlahHari },
      (_, i) => new Date(bulan.getFullYear(), bulan.getMonth(), i + 1),
    ),
  ];
  while (sel.length % 7 !== 0) sel.push(null);

  const geserBulan = (delta) =>
    setBulan((b) => new Date(b.getFullYear(), b.getMonth() + delta, 1));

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
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xl font-bold text-slate-900 dark:text-white">
              {NAMA_BULAN[bulan.getMonth()]} {bulan.getFullYear()}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {namaHariTerpilih}, {terpilih.getDate()}{" "}
              {NAMA_BULAN[terpilih.getMonth()]}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => geserBulan(-1)}
              aria-label="Bulan sebelumnya"
              className="app-press w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => geserBulan(1)}
              aria-label="Bulan berikutnya"
              className="app-press w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300"
            >
              <FontAwesomeIcon icon={faChevronRight} className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4">
          <div className="grid grid-cols-7 mb-2 text-center text-xs font-medium text-slate-400">
            {HURUF_HARI.map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {sel.map((tgl, i) => {
              if (!tgl) return <span key={`kosong-${i}`} />;
              const adaKelas = perHari[HARI_BY_INDEX[tgl.getDay()]]?.length > 0;
              const dipilih = sameDay(tgl, terpilih);
              const hariIni = sameDay(tgl, today);
              return (
                <button
                  key={tgl.getDate()}
                  type="button"
                  onClick={() => setTerpilih(tgl)}
                  aria-pressed={dipilih}
                  className={`relative mx-auto w-10 h-10 rounded-full text-sm transition-colors flex items-center justify-center ${
                    dipilih
                      ? "bg-slate-900 text-white font-bold dark:bg-white dark:text-slate-900"
                      : hariIni
                        ? "text-red-600 dark:text-red-400 font-bold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {tgl.getDate()}
                  {adaKelas && (
                    <span
                      className={`absolute bottom-1 w-1 h-1 rounded-full ${
                        dipilih
                          ? "bg-white dark:bg-slate-900"
                          : "bg-red-500"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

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
