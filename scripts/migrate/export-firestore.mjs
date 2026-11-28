// Ekspor Firestore ke JSON per collection, sebagai bahan impor ke PostgreSQL.
//
// Jalankan di mesin lokal dengan service account Firebase (JANGAN di-commit):
//   GOOGLE_APPLICATION_CREDENTIALS=/path/ke/serviceAccount.json node scripts/migrate/export-firestore.mjs
//
// Hasil: scripts/migrate/out/<collection>.json dan _report.json.
// Folder out/ berisi data pribadi (WB, pendaftar, foto). Diabaikan git lewat .gitignore.
// Hapus setelah impor selesai dan tervalidasi.

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, Timestamp, GeoPoint, DocumentReference } from 'firebase-admin/firestore';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Collection yang diekspor. Sengaja TIDAK ada:
// - wbSecrets: berisi password plaintext. Diekspor terpisah lewat export-wb-secrets.ts,
//   langsung dienkripsi di memori.
// - konten: tidak dipakai di kode.
const COLLECTIONS = [
  'users',
  'admins',            // digabung ke users saat impor; diekspor untuk rekonsiliasi
  'wbNik',             // diekspor untuk cek konsistensi dengan users.nik
  'wbPhotos',
  'registrations',
  'subjects',
  'schedules',
  'classSessions',
  'presensi',
  'tugas',
  'invoices',
  'news',
  'notifications',
  'notificationReads',
  'auditLogs',
  'mail',
];

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, 'out');

// Timestamp -> ISO string, GeoPoint -> {lat,lng}, DocumentReference -> {__ref}.
function toJson(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof GeoPoint) return { lat: value.latitude, lng: value.longitude };
  if (value instanceof DocumentReference) return { __ref: value.path };
  if (Array.isArray(value)) return value.map(toJson);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toJson(v)]));
  }
  return value;
}

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

await mkdir(OUT, { recursive: true });

const counts = {};
for (const name of COLLECTIONS) {
  const snap = await db.collection(name).get();
  const rows = snap.docs.map((d) => ({ ...toJson(d.data()), id: d.id }));
  await writeFile(path.join(OUT, `${name}.json`), JSON.stringify(rows, null, 2));
  counts[name] = rows.length;
  console.log(`${name}: ${rows.length}`);
}

await writeFile(
  path.join(OUT, '_report.json'),
  JSON.stringify({ exportedAt: new Date().toISOString(), counts }, null, 2),
);
console.log(`Selesai. Hasil di ${OUT}`);
