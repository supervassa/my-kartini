import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { installNoZoom } from "./utils/noZoom.js";
import { registerSW } from "virtual:pwa-register";
import { LANDING_HOST } from "./config/siteHosts";

installNoZoom();

// PWA hanya di app.kartini.sch.id. Landing (kartini.sch.id) tidak memakai service
// worker, jadi SW dan cache lama di sana dibersihkan supaya landing tidak tersaji
// dari build lama. Di localhost dan host lain, PWA tetap aktif seperti biasa.
if (window.location.hostname === LANDING_HOST) {
  navigator.serviceWorker
    ?.getRegistrations()
    .then((regs) => regs.forEach((reg) => reg.unregister()));
  caches?.keys().then((keys) => keys.forEach((key) => caches.delete(key)));
} else {
  // Saat build baru dirilis, service worker baru langsung aktif (skipWaiting) dan
  // halaman dimuat ulang otomatis. Tanpa baris ini, plugin hanya menyisipkan
  // registrasi polos yang tidak me-reload halaman, jadi user harus F5 manual.
  // Interval cek 5 menit supaya tab yang dibiarkan terbuka tetap ikut update.
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        setInterval(() => registration.update(), 5 * 60 * 1000);
      }
    },
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
