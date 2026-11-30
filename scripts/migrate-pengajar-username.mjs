/**
 * Migrasi pengajar lama (login pakai email) ke login username + password, seperti WB.
 *
 * Untuk setiap pengajar yang belum punya username:
 *  - username disarankan dari nama (sama dengan aturan di form Tambah Pengajar)
 *  - password di-generate (format sama dengan WB)
 *  - akun Auth dipindah ke synthetic email username@pengajar.pkbm-kartini.local
 *    dan diberi password baru. Email lama TIDAK bisa dipakai login lagi.
 *  - users/{uid}: username ditulis, email lama dipindah ke emailKontak
 *  - pengajarSecrets/{uid}: password disimpan (supaya admin bisa Lihat / Ekspor)
 *  - hasil ditulis ke scripts/migrate/out/ (folder ini sudah di .gitignore)
 *
 * Skrip lokal sekali-jalan — TIDAK di-deploy. Butuh service account key (Admin SDK).
 *
 * ── Pemakaian ────────────────────────────────────────────────────────────────
 *  node scripts/migrate-pengajar-username.mjs --key <file-key.json>        # DRY RUN
 *  node scripts/migrate-pengajar-username.mjs --key <file-key.json> --yes  # eksekusi
 *
 * PERINGATAN: setelah --yes, pengajar yang bersangkutan tidak bisa login dengan email
 * lamanya. Berikan username dan password dari CSV hasil migrasi sebelum/saat itu juga.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  buildPengajarLoginEmail,
  generateWbPassword,
  suggestUsernamePengajar,
} from "../src/utils/wbLogin.js";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const valOf = (f, d) => {
  const i = args.indexOf(f);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

const APPLY = has("--yes");
const KEY_PATH = resolve(process.cwd(), valOf("--key", "serviceAccountKey.json"));
const OUT_DIR = resolve(process.cwd(), "scripts/migrate/out");

let serviceAccount;
try {
  serviceAccount = JSON.parse(readFileSync(KEY_PATH, "utf8"));
} catch {
  console.error(`\n✗ Tidak bisa membaca service account key di:\n  ${KEY_PATH}\n`);
  process.exit(1);
}

initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
const db = getFirestore();

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

console.log(
  APPLY
    ? "\n=== EKSEKUSI (--yes): login pengajar lama akan DIPINDAH ke username ==="
    : "\n=== DRY RUN: tidak ada yang diubah. Tambah --yes untuk eksekusi. ===",
);
console.log("");

// 1. Semua pengajar (kd_role 33).
const snap = await db.collection("users").where("kd_role", "==", 33).get();
const all = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
const taken = all.map((p) => p.username).filter(Boolean);
const targets = all.filter((p) => !p.username);

if (targets.length === 0) {
  console.log("Tidak ada pengajar lama tanpa username. Tidak ada yang perlu dilakukan.");
  process.exit(0);
}

// 2. Rencana per pengajar. Email login lama diambil dari akun Auth (sumber kebenaran login).
const plan = [];
for (const p of targets) {
  let oldEmail = "";
  try {
    const u = await auth.getUser(p.uid);
    oldEmail = u.email || "";
  } catch (e) {
    console.log(`  ! ${p.nama}: akun Auth tidak ditemukan (${e.code}), dilewati.`);
    continue;
  }
  const username = suggestUsernamePengajar(p.nama, taken);
  taken.push(username);
  plan.push({
    uid: p.uid,
    nama: p.nama || "",
    oldEmail,
    username,
    newEmail: buildPengajarLoginEmail(username),
    password: null,
  });
}

console.log(`Pengajar lama tanpa username: ${targets.length}`);
console.log(`Akan dimigrasi            : ${plan.length}`);
console.log("");
for (const r of plan) {
  console.log(`  - ${r.nama}`);
  console.log(`      login lama : ${r.oldEmail}`);
  console.log(`      username   : ${r.username}`);
}

if (!APPLY) {
  console.log("\nDRY RUN selesai. Jalankan ulang dengan --yes untuk memigrasi daftar di atas.");
  process.exit(0);
}

// 3. Eksekusi. Password dibuat di sini, tidak pernah ditampilkan di dry run.
const rows = ["Nama,Username,Password,Email Kontak"];
let ok = 0;
let failed = 0;
for (const r of plan) {
  r.password = generateWbPassword();
  try {
    await auth.updateUser(r.uid, { email: r.newEmail, password: r.password });
  } catch (e) {
    failed += 1;
    console.error(`  ✗ ${r.nama}: gagal update Auth (${e.code || e.message}). Dilewati.`);
    continue;
  }
  const ref = db.collection("users").doc(r.uid);
  await ref.update({
    username: r.username,
    email: r.newEmail,
    emailKontak: r.oldEmail,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await db.collection("pengajarSecrets").doc(r.uid).set({
    pwd: r.password,
    username: r.username,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await db.collection("auditLogs").add({
    action: "UPDATE",
    module: "MANAJEMEN_PENGAJAR",
    targetId: r.uid,
    targetType: "manajemen_pengajar",
    performedBy: "system",
    performedByName: "Skrip migrasi username",
    performedByEmail: "",
    timestamp: FieldValue.serverTimestamp(),
    metadata: { event: "MIGRASI_USERNAME" },
  });
  rows.push([r.nama, r.username, r.password, r.oldEmail].map(csvCell).join(","));
  ok += 1;
}

mkdirSync(OUT_DIR, { recursive: true });
const date = new Date().toISOString().slice(0, 10);
const outFile = join(OUT_DIR, `kredensial-pengajar-migrasi-${date}.csv`);
writeFileSync(outFile, "﻿" + rows.join("\r\n"), "utf8");

console.log(`\nSelesai. Berhasil: ${ok}, gagal: ${failed}.`);
console.log(`Kredensial ditulis ke: ${outFile}`);
console.log("File ini berisi password. Bagikan lalu hapus, jangan di-commit.");
