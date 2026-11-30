// Impor hasil ekspor Firestore (scripts/migrate/out/) ke Supabase.
//
// Default: DRY RUN. Hanya membaca, mengubah, dan menulis laporan (out/import-report.json).
// Tulis sungguhan: tambahkan --apply.
//
//   node --experimental-strip-types --env-file=.env.migrasi scripts/migrate/import-supabase.mjs
//   node --experimental-strip-types --env-file=.env.migrasi scripts/migrate/import-supabase.mjs --apply
//
// Variabel (JANGAN di-commit, isi di .env.migrasi):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   (wajib untuk --apply)
//   VITE_SUPABASE_ANON_KEY                    (untuk --send-reset)
//   WB_SECRET_KEY_V<n>, WB_SECRET_CURRENT_VERSION  (untuk --wb-passwords=carry)
//
// Opsi:
//   --wb-passwords=carry  (default) password WB lama dibuka dari wb_secrets.json dan dipakai
//                         sebagai password Auth. WB tetap login dengan password yang sudah mereka kenal.
//   --wb-passwords=reset  password Auth acak; admin mereset WB lewat Edge Function wb-secret.
//   --send-reset          kirim email set-password ke akun non-WB (staf, pengajar, calon).
//
// Urutan: akun Auth dibuat dulu (untuk mendapat auth_id), lalu tabel sesuai IMPORT_ORDER,
// lalu wb_secrets (ciphertext tetap valid karena user_id = UID Firebase lama, sama dengan AAD).

import { createClient } from "@supabase/supabase-js";
import { readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decryptWbSecret, generateWbPassword } from "../../supabase/functions/_shared/wbSecret.ts";
import {
  IMPORT_ORDER,
  auditWbNik,
  transformAuditLogs,
  transformClassSessions,
  transformInvoices,
  transformMail,
  transformNews,
  transformNotificationReads,
  transformNotifications,
  transformPresensi,
  transformRegistrations,
  transformSchedules,
  transformSubjects,
  transformTugas,
  transformUsers,
  transformWbPhotos,
} from "./transform.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "out");
const args = new Set(process.argv.slice(2));
const APPLY = args.has("--apply");
const SEND_RESET = args.has("--send-reset");
const WB_MODE = [...args].find((a) => a.startsWith("--wb-passwords="))?.split("=")[1] ?? "carry";
const CHUNK = 200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const log = (...m) => console.log(...m);

async function readJson(name, fallback = []) {
  const file = path.join(OUT, `${name}.json`);
  try {
    await access(file);
  } catch {
    log(`  (lewati: ${name}.json tidak ada)`);
    return fallback;
  }
  return JSON.parse(await readFile(file, "utf8"));
}

// ---------------------------------------------------------------------------
// 1. Baca dan ubah
// ---------------------------------------------------------------------------
log("==> Baca ekspor");
const [users, admins, wbNik, subjects, schedules, tugas, news, classSessions, presensi, invoices,
  registrations, notifications, notificationReads, auditLogs, wbPhotos, mail, wbSecretRows] = await Promise.all([
  readJson("users"), readJson("admins"), readJson("wbNik"), readJson("subjects"), readJson("schedules"),
  readJson("tugas"), readJson("news"), readJson("classSessions"), readJson("presensi"), readJson("invoices"),
  readJson("registrations"), readJson("notifications"), readJson("notificationReads"), readJson("auditLogs"),
  readJson("wbPhotos"), readJson("mail"), readJson("wb_secrets"),
]);

log("==> Ubah ke bentuk tabel");
const issues = [];
const userT = transformUsers(users, admins);
issues.push(...userT.issues);
issues.push(...auditWbNik(wbNik, userT.rows));

const tables = {
  users: userT.rows,
  subjects: transformSubjects(subjects).rows,
  schedules: transformSchedules(schedules).rows,
  tugas: transformTugas(tugas).rows,
  class_sessions: transformClassSessions(classSessions).rows,
  presensi: transformPresensi(presensi).rows,
  invoices: transformInvoices(invoices).rows,
  registrations: transformRegistrations(registrations).rows,
  news: transformNews(news).rows,
  notifications: transformNotifications(notifications).rows,
  notification_reads: transformNotificationReads(notificationReads).rows,
  audit_logs: transformAuditLogs(auditLogs).rows,
  wb_photos: transformWbPhotos(wbPhotos).rows,
  mail_outbox: transformMail(mail).rows,
};
for (const [name, rows] of Object.entries(tables)) log(`  ${name}: ${rows.length}`);
log(`  wb_secrets: ${wbSecretRows.length}`);
log(`  isu terdeteksi: ${issues.length}`);

// ---------------------------------------------------------------------------
// 2. Password WB (dibuka dari ekspor terenkripsi; plaintext hanya di memori)
// ---------------------------------------------------------------------------
const wbPasswordByUser = new Map();
if (WB_MODE === "carry" && wbSecretRows.length > 0) {
  const keys = {};
  for (const [name, value] of Object.entries(process.env)) {
    const m = /^WB_SECRET_KEY_V(\d+)$/.exec(name);
    if (m && value) keys[Number(m[1])] = value;
  }
  for (const row of wbSecretRows) {
    try {
      const pwd = await decryptWbSecret(row.ciphertext, row.user_id, row.key_version, keys);
      wbPasswordByUser.set(row.user_id, pwd);
    } catch {
      issues.push({ collection: "wb_secrets", id: row.user_id, reason: "tidak bisa didekripsi (kunci tidak cocok)" });
    }
  }
  log(`  password WB yang bisa dipakai ulang: ${wbPasswordByUser.size}`);
}

const report = {
  mode: APPLY ? "apply" : "dry-run",
  wbPasswords: WB_MODE,
  counts: Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])),
  wb_secrets: wbSecretRows.length,
  issues,
  errors: [],
  auth: { created: 0, existing: 0, failed: 0, resetSent: 0 },
};

if (!APPLY) {
  await writeFile(path.join(OUT, "import-report.json"), JSON.stringify(report, null, 2));
  log(`\nDRY RUN selesai. Laporan: ${path.join(OUT, "import-report.json")}`);
  log("Jalankan dengan --apply untuk menulis ke Supabase.");
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 3. Tulis ke Supabase (service role)
// ---------------------------------------------------------------------------
const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi");
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

// Peta email -> id Auth yang sudah ada (supaya impor bisa diulang).
const existingByEmail = new Map();
for (let page = 1; ; page += 1) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  for (const u of data.users) existingByEmail.set(u.email?.toLowerCase(), u.id);
  if (data.users.length < 1000) break;
}

log("==> Akun Auth");
const resetTargets = [];
for (const row of tables.users) {
  if (!row.email || row.email.endsWith("@unknown.local")) {
    report.auth.failed += 1;
    report.errors.push({ table: "auth", id: row.id, message: "email tidak valid" });
    continue;
  }
  const existing = existingByEmail.get(row.email);
  if (existing) {
    row.auth_id = existing;
    report.auth.existing += 1;
    continue;
  }
  const carried = row.role === "wb" && WB_MODE === "carry" ? wbPasswordByUser.get(row.id) : undefined;
  const password = carried ?? (row.role === "wb" ? generateWbPassword() : `Tmp-${crypto.randomUUID()}`);
  const { data, error } = await admin.auth.admin.createUser({
    email: row.email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    report.auth.failed += 1;
    report.errors.push({ table: "auth", id: row.id, message: error?.message ?? "gagal" });
    continue;
  }
  row.auth_id = data.user.id;
  existingByEmail.set(row.email, data.user.id);
  report.auth.created += 1;
  if (row.role !== "wb" && SEND_RESET) resetTargets.push(row.email);
}

// Baris users tanpa auth_id tidak bisa login, tapi tetap ikut diimpor (data tidak hilang).
const upsertChunks = async (table, rows, onConflict) => {
  let ok = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const { error } = await admin.from(table).upsert(chunk, { onConflict });
    if (!error) {
      ok += chunk.length;
      continue;
    }
    // Jika satu baris dalam chunk bermasalah, ulangi per baris agar baris lain tetap masuk.
    for (const row of chunk) {
      const { error: rowError } = await admin.from(table).upsert(row, { onConflict });
      if (rowError) report.errors.push({ table, id: row.id ?? row.user_id, message: rowError.message });
      else ok += 1;
    }
  }
  return ok;
};

log("==> Tabel");
const pkOf = { notification_reads: "user_id", wb_photos: "user_id" };
for (const table of IMPORT_ORDER) {
  const rows = tables[table] ?? [];
  const ok = await upsertChunks(table, rows, pkOf[table] ?? "id");
  log(`  ${table}: ${ok}/${rows.length}`);
}

log("==> wb_secrets (ciphertext dari ekspor)");
{
  const ok = await upsertChunks("wb_secrets", wbSecretRows.map((r) => ({
    user_id: r.user_id,
    ciphertext: r.ciphertext,
    key_version: r.key_version,
  })), "user_id");
  log(`  wb_secrets: ${ok}/${wbSecretRows.length}`);
}

if (SEND_RESET && resetTargets.length > 0) {
  log("==> Email set-password");
  const anon = createClient(url, process.env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const redirectTo = `${process.env.APP_URL ?? ""}/login`;
  for (const email of resetTargets) {
    const { error } = await anon.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) report.errors.push({ table: "reset", id: email, message: error.message });
    else report.auth.resetSent += 1;
    await sleep(1500); // hindari batas kirim email
  }
  log(`  terkirim: ${report.auth.resetSent}/${resetTargets.length}`);
}

await writeFile(path.join(OUT, "import-report.json"), JSON.stringify(report, null, 2));
log(`\nSelesai. Laporan: ${path.join(OUT, "import-report.json")}`);
log(`Error: ${report.errors.length}. Isu data: ${issues.length}.`);
