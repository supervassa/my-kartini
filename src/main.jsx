import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { installNoZoom } from "./utils/noZoom.js";
import { registerSW } from "virtual:pwa-register";

installNoZoom();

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

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
