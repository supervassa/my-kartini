/**
 * Bersihkan akun Firebase Authentication yatim: akun yang masih ada di Auth, tapi dokumen
 * users/{uid}-nya sudah tidak ada. Akibatnya login berhasil lalu langsung ditolak dengan
 * "Data pengguna tidak ditemukan di sistem." (lihat AuthContext.jsx).
 *
 * Penyebab umum: pengajar/WB dihapus dari menu admin (dokumen users dihapus, akun Auth tidak
 * ikut karena client SDK tidak bisa menghapus akun Auth orang lain), atau pembuatan akun gagal
 * di tengah jalan pada versi lama.
 *
 * Skrip lokal sekali-jalan — TIDAK di-deploy, TIDAK bagian dari aplikasi. Pola sama dengan
 * scripts/cleanup-wb.mjs (butuh service account key).
 *
 * ── Persiapan ────────────────────────────────────────────────────────────────
 *  Firebase Console -> ⚙ Project settings -> Service accounts
 *    -> "Generate new private key" -> simpan sebagai ./serviceAccountKey.json
 *    (sudah masuk .gitignore; JANGAN di-commit)
 *
 * ── Pemakaian ────────────────────────────────────────────────────────────────
 *  node scripts/cleanup-orphan-auth.mjs                    # DRY RUN: hanya daftar yatim
 *  node scripts/cleanup-orphan-auth.mjs --email a@b.com,c@d.com   # DRY RUN, dibatasi beberapa email
 *  node scripts/cleanup-orphan-auth.mjs --yes              # hapus akun yatim dari Auth
 *  node scripts/cleanup-orphan-auth.mjs --yes --email a@b.com,c@d.com
 *
 *  Opsi lain:
 *   --key <path>   lokasi file service account (default ./serviceAccountKey.json)
 *
 * Catatan:
 *  - Akun yang dibuat < 1 jam lalu dilewati: bisa jadi sedang dalam proses pendaftaran
 *    (akun Auth sudah ada, dokumen users belum ditulis).
 *  - Tidak menyentuh dokumen Firestore apa pun. Hanya akun Auth yang dihapus.
 *  - Penghapusan akun Auth TIDAK bisa dibatalkan. Pastikan daftar dry run sudah benar.
 *  - Setelah dihapus, pengajar yang bersangkutan ditambahkan ulang lewat menu Data Pengajar
 *    (login pakai username + password), dan email aslinya disimpan sebagai email kontak.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const valOf = (f, d) => {
  const i = args.indexOf(f);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

const APPLY = has("--yes");
const KEY_PATH = resolve(process.cwd(), valOf("--key", "serviceAccountKey.json"));
const ONLY_EMAILS = new Set(
  valOf("--email", "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);
const MIN_AGE_MS = 60 * 60 * 1000; // akun lebih muda dari 1 jam dilewati
const DELETE_BATCH = 1000; // batas admin.auth().deleteUsers()

let serviceAccount;
try {
  serviceAccount = JSON.parse(readFileSync(KEY_PATH, "utf8"));
} catch {
  console.error(
    `\n✗ Tidak bisa membaca service account key di:\n  ${KEY_PATH}\n` +
      `  Unduh dari Firebase Console -> Project settings -> Service accounts.\n`,
  );
  process.exit(1);
}

initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
const db = getFirestore();

console.log(
  APPLY
    ? "\n=== MODE EKSEKUSI (--yes): akun Auth yatim akan DIHAPUS ==="
    : "\n=== DRY RUN: tidak ada yang dihapus. Tambah --yes untuk eksekusi. ===",
);
if (ONLY_EMAILS.size) console.log(`(dibatasi ke email: ${[...ONLY_EMAILS].join(", ")})`);
console.log("");

// 1. Semua akun Auth (paginasi, 1000 per halaman).
const authUsers = [];
let pageToken;
do {
  const page = await auth.listUsers(1000, pageToken);
  authUsers.push(...page.users);
  pageToken = page.pageToken;
} while (pageToken);

// 2. Semua uid yang punya dokumen users/ (hanya id, tanpa membaca isi dokumen).
const usersSnap = await db.collection("users").select().get();
const profileIds = new Set(usersSnap.docs.map((d) => d.id));

// 3. Yatim = punya akun Auth, tapi tidak punya dokumen users.
const now = Date.now();
const candidates = authUsers.filter((u) => {
  if (profileIds.has(u.uid)) return false;
  if (ONLY_EMAILS.size && !ONLY_EMAILS.has((u.email || "").toLowerCase())) return false;
  return true;
});
const orphans = candidates.filter(
  (u) => now - Date.parse(u.metadata.creationTime) >= MIN_AGE_MS,
);
const tooNew = candidates.length - orphans.length;

console.log(`Akun Auth          : ${authUsers.length}`);
console.log(`Dokumen users      : ${profileIds.size}`);
console.log(`Akun Auth yatim    : ${orphans.length}`);
if (tooNew) console.log(`Dilewati (< 1 jam) : ${tooNew}`);
console.log("");

for (const u of orphans) {
  console.log(
    `  - ${u.email || "(tanpa email)"}  uid=${u.uid}  dibuat=${u.metadata.creationTime}`,
  );
}

if (orphans.length === 0) {
  console.log("Tidak ada akun yatim. Tidak ada yang perlu dilakukan.");
  process.exit(0);
}

if (!APPLY) {
  console.log("\nDRY RUN selesai. Jalankan ulang dengan --yes untuk menghapus daftar di atas.");
  process.exit(0);
}

// 4. Hapus dari Auth, per batch.
let deleted = 0;
let failed = 0;
for (let i = 0; i < orphans.length; i += DELETE_BATCH) {
  const uids = orphans.slice(i, i + DELETE_BATCH).map((u) => u.uid);
  const res = await auth.deleteUsers(uids);
  deleted += res.successCount;
  failed += res.failureCount;
  for (const err of res.errors) {
    console.error(`  ✗ ${uids[err.index]}: ${err.error?.message}`);
  }
}
console.log(`\nSelesai. Dihapus: ${deleted}, gagal: ${failed}.`);
