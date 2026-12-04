// Pengganti service worker lama (PWA versi sebelumnya di pkbm-kartini.web.app).
// Browser yang masih memasang PWA lama akan mengambil file ini, lalu membersihkan cache
// dan berhenti. Setelah itu halaman selalu diambil dari server dan tidak dialihkan otomatis.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
    })(),
  );
});
