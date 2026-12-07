import { useCallback, useEffect, useRef, useState } from "react";

// Cari elemen yang sedang terlihat dari daftar id data-tour (urutan = prioritas).
// Layout punya dua versi menu: sidebar (desktop) dan tab bawah (mobile). Yang tersembunyi dilewati.
const cariTarget = (ids) => {
  for (const id of ids) {
    const el = [...document.querySelectorAll(`[data-tour="${id}"]`)].find(
      (n) => n.getClientRects().length > 0,
    );
    if (el) return el;
  }
  return null;
};

const JARAK = 12;
const LEBAR_POPOVER = 320;

// Panduan singkat: menyorot satu bagian layar per langkah.
// steps: [{ ids: ["nav-wb-jadwal", ...], judul, isi }]. Tanpa target yang terlihat, langkah tampil di tengah.
const AppTour = ({ steps, onSelesai }) => {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const tombolUtama = useRef(null);

  const langkah = steps[index];
  const terakhir = index === steps.length - 1;
  const idsKey = (langkah.ids || []).join("|");

  const ukur = useCallback(() => {
    const el = cariTarget(idsKey ? idsKey.split("|") : []);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [idsKey]);

  // Gulir ke target, lalu ukur ulang setelah gulir selesai dan saat layar berubah.
  useEffect(() => {
    const el = cariTarget(idsKey ? idsKey.split("|") : []);
    // inline "nearest": jangan menggeser layar ke samping (kontainer utama memakai overflow tersembunyi).
    // Gulir vertikal saja. scrollIntoView juga bisa menggeser kontainer yang overflow-nya tersembunyi ke samping.
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2 + el.offsetHeight / 2;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    const frame = requestAnimationFrame(ukur);
    const timer = setTimeout(ukur, 400);
    window.addEventListener("resize", ukur);
    window.addEventListener("scroll", ukur, true);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("resize", ukur);
      window.removeEventListener("scroll", ukur, true);
    };
  }, [idsKey, ukur]);

  useEffect(() => {
    tombolUtama.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onSelesai?.();
      if (e.key === "ArrowRight" && !terakhir) setIndex((i) => i + 1);
      if (e.key === "ArrowLeft" && index > 0) setIndex((i) => i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, terakhir, onSelesai]);

  // Posisi popover: di atas target jika target ada di bagian bawah layar, sebaliknya di bawah.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let posisiPopover = { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const kiri = Math.min(
      Math.max(16, rect.left + rect.width / 2 - LEBAR_POPOVER / 2),
      vw - LEBAR_POPOVER - 16,
    );
    const diBawah = rect.top + rect.height / 2 > vh / 2;
    posisiPopover = {
      left: kiri,
      ...(diBawah
        ? { bottom: vh - rect.top + JARAK }
        : { top: rect.bottom + JARAK }),
    };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan aplikasi"
      className="fixed inset-0 z-[80]"
    >
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl transition-all duration-300"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            // Cincin putih + redup di luar sorotan. Satu box-shadow saja, supaya tidak saling menimpa.
            boxShadow:
              "0 0 0 2px rgba(255, 255, 255, 0.9), 0 0 0 9999px rgba(15, 23, 42, 0.62)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-slate-900/60" />
      )}

      <div
        className="absolute w-80 max-w-[calc(100vw-2rem)] rounded-3xl bg-white p-5 shadow-2xl dark:bg-slate-900"
        style={posisiPopover}
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
          Langkah {index + 1} dari {steps.length}
        </p>
        <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
          {langkah.judul}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {langkah.isi}
        </p>

        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {steps.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-5 bg-red-600" : "w-1.5 bg-slate-300 dark:bg-slate-600"
              }`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSelesai}
            className="rounded-lg px-2 py-2 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Lewati
          </button>
          <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => i - 1)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Kembali
              </button>
            )}
            <button
              ref={tombolUtama}
              type="button"
              onClick={() => (terakhir ? onSelesai?.() : setIndex((i) => i + 1))}
              className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-600/25 hover:bg-red-500"
            >
              {terakhir ? "Selesai" : "Lanjut"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppTour;
