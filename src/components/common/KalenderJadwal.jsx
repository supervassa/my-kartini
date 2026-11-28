import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import {
  HARI_BY_INDEX,
  HURUF_HARI,
  NAMA_BULAN,
  sameDay,
} from "../../utils/kalender";

// Kalender bulanan ringkas untuk tampilan mobile.
// terpilih: tanggal yang dipilih; onPilih(tanggal) dipanggil saat tanggal di-tap;
// adaJadwalPada(tanggal) -> true kalau hari itu ada kelas (diberi titik merah).
const KalenderJadwal = ({ terpilih, onPilih, adaJadwalPada }) => {
  const [bulan, setBulan] = useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });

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

  const namaHari = HARI_BY_INDEX[terpilih.getDay()];

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-bold text-slate-900 dark:text-white">
            {NAMA_BULAN[bulan.getMonth()]} {bulan.getFullYear()}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {namaHari}, {terpilih.getDate()} {NAMA_BULAN[terpilih.getMonth()]}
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
            const adaKelas = adaJadwalPada(tgl);
            const dipilih = sameDay(tgl, terpilih);
            const hariIni = sameDay(tgl, today);
            return (
              <button
                key={tgl.getDate()}
                type="button"
                onClick={() => onPilih(tgl)}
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
                      dipilih ? "bg-white dark:bg-slate-900" : "bg-red-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};

export default KalenderJadwal;
