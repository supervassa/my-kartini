// Membaca hasil ekspor Firestore (out/*.json) dan mengubahnya ke bentuk tabel Supabase.
// Dipakai bersama oleh import-supabase.mjs (impor langsung lewat API) dan to-csv.mjs (CSV).
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import {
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

const NOOP = () => {};

// Tabel yang sengaja dikosongkan saat impor (lihat catatan di loadTables).
export const TABEL_DIKOSONGKAN = ["presensi", "class_sessions"];

async function readJson(outDir, name, log, fallback = []) {
  const file = path.join(outDir, `${name}.json`);
  try {
    await access(file);
  } catch {
    log(`  (lewati: ${name}.json tidak ada)`);
    return fallback;
  }
  return JSON.parse(await readFile(file, "utf8"));
}

// Mengembalikan { tables, issues, wbSecretRows }.
// tables: { nama_tabel: [baris...] } dalam bentuk kolom snake_case.
export async function loadTables(outDir, log = NOOP) {
  const [users, admins, wbNik, subjects, schedules, tugas, news, classSessions, presensi, invoices,
    registrations, notifications, notificationReads, auditLogs, wbPhotos, mail, wbSecretRows] = await Promise.all([
    readJson(outDir, "users", log),
    readJson(outDir, "admins", log),
    readJson(outDir, "wbNik", log),
    readJson(outDir, "subjects", log),
    readJson(outDir, "schedules", log),
    readJson(outDir, "tugas", log),
    readJson(outDir, "news", log),
    readJson(outDir, "classSessions", log),
    readJson(outDir, "presensi", log),
    readJson(outDir, "invoices", log),
    readJson(outDir, "registrations", log),
    readJson(outDir, "notifications", log),
    readJson(outDir, "notificationReads", log),
    readJson(outDir, "auditLogs", log),
    readJson(outDir, "wbPhotos", log),
    readJson(outDir, "mail", log),
    readJson(outDir, "wb_secrets", log),
  ]);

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

  // Keputusan pemilik data: presensi dan sesi kelas dikosongkan saat impor.
  // Data sumbernya tetap ada di out/ sebagai arsip, tapi tidak ikut dimuat ke database.
  for (const name of TABEL_DIKOSONGKAN) {
    tables[name] = [];
  }

  return { tables, issues, wbSecretRows };
}
