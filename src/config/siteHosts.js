// Pemisahan domain: landing publik di LANDING_HOST, aplikasi (PWA) di APP_HOST.
// Satu build yang sama dipakai keduanya; hostname menentukan path yang boleh dibuka.
// Di localhost dan host lain tidak ada pemisahan (semua route aktif, untuk dev).
// File ini tanpa import, supaya bisa dites langsung dengan node.

export const LANDING_HOST = "kartini.sch.id";
export const APP_HOST = "app.kartini.sch.id";
export const LANDING_ORIGIN = `https://${LANDING_HOST}`;
export const APP_ORIGIN = `https://${APP_HOST}`;

// Path milik aplikasi. Dibuka di landing, dialihkan ke APP_ORIGIN.
const APP_PATHS = [
  "/login",
  "/reset-password",
  "/daftar",
  "/pendaftaran",
  "/superadmin",
  "/admin",
  "/wb",
  "/pengajar",
  "/unauthorized",
];

// Path milik landing. Dibuka di app, dialihkan ke LANDING_ORIGIN.
// "/" ditangani terpisah di AppRoutes (di app menjadi /login).
const LANDING_PATHS = [
  "/profil",
  "/sdm",
  "/kontak",
  "/berita",
  "/kebijakan-privasi",
];

const matchesPrefix = (pathname, prefixes) =>
  prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

// URL tujuan jika path ini milik domain lain, atau null jika boleh dirender di sini.
export function resolveHostRedirect({
  hostname,
  pathname,
  search = "",
  hash = "",
}) {
  const rest = `${pathname}${search}${hash}`;
  if (hostname === LANDING_HOST && matchesPrefix(pathname, APP_PATHS)) {
    return `${APP_ORIGIN}${rest}`;
  }
  if (hostname === APP_HOST && matchesPrefix(pathname, LANDING_PATHS)) {
    return `${LANDING_ORIGIN}${rest}`;
  }
  return null;
}

// Tautan ke beranda dari aplikasi. Di app menjadi URL landing, di tempat lain path biasa.
export function landingHref(path = "/") {
  if (typeof window !== "undefined" && window.location.hostname === APP_HOST) {
    return `${LANDING_ORIGIN}${path}`;
  }
  return path;
}
