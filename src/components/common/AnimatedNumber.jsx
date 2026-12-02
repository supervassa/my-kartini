import { useEffect, useRef, useState } from "react";

// Angka yang naik perlahan dari nilai sebelumnya sampai nilai baru saat terlihat di layar.
// Menghormati pengaturan "kurangi gerakan" di perangkat: langsung tampil tanpa animasi.
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const AnimatedNumber = ({
  value,
  locale = "id-ID",
  duration = 1400,
  className = "",
}) => {
  const target = Number(value) || 0;
  const ref = useRef(null);
  const shownRef = useRef(0);
  // Tanpa IntersectionObserver (browser lama), animasi langsung berjalan.
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const [display, setDisplay] = useState(0);

  // Mulai animasi saat elemen masuk layar (sekali; setelah itu tetap terlihat).
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Hitung angka bertahap dengan easing (cepat di awal, melambat di akhir).
  useEffect(() => {
    if (!visible || prefersReducedMotion()) return undefined;
    const from = shownRef.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const current = Math.round(from + (target - from) * eased);
      shownRef.current = current;
      setDisplay(current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, visible, duration]);

  const shown = prefersReducedMotion() ? target : display;

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {shown.toLocaleString(locale)}
    </span>
  );
};

export default AnimatedNumber;
