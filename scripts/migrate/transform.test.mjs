// Uji transformasi Firestore -> baris Postgres. Tanpa jaringan.
//   node scripts/migrate/transform.test.mjs
import assert from "node:assert/strict";
import {
  transformAuditLogs,
  transformClassSessions,
  transformMail,
  transformNotificationReads,
  transformPresensi,
  transformRegistrations,
  transformSubjects,
  transformUsers,
  auditWbNik,
  uuidFromId,
} from "./transform.mjs";

const results = [];
const test = (name, fn) => {
  try {
    fn();
    results.push(`PASS ${name}`);
  } catch (err) {
    results.push(`FAIL ${name}: ${err.message}`);
    process.exitCode = 1;
  }
};

test("users: WB status string -> status_wb, status_aktif null", () => {
  const { rows } = transformUsers([
    { id: "w1", role: "wb", kd_role: 22, nama: "WB", email: "A@B.ID", status: "AKTIF", nomorInduk: "202610001", nik: "3271000000000001", paket: "Paket A" },
  ]);
  assert.equal(rows[0].status_wb, "AKTIF");
  assert.equal(rows[0].status_aktif, null);
  assert.equal(rows[0].email, "a@b.id", "email dikecilkan");
  assert.equal(rows[0].kd_role, 22);
});

test("users: WB status boolean lama dinormalisasi", () => {
  const { rows } = transformUsers([
    { id: "w2", role: "wb", kd_role: 22, nama: "Lama", email: "l@x.id", status: false, nomorInduk: "202610002" },
    { id: "w3", role: "wb", kd_role: 22, nama: "Aktif", email: "a@x.id", status: true, nomorInduk: "202610003" },
  ]);
  assert.equal(rows[0].status_wb, "NONAKTIF");
  assert.equal(rows[1].status_wb, "AKTIF");
});

test("users: staf dan pengajar -> status_aktif boolean, status_wb null", () => {
  const { rows } = transformUsers([
    { id: "a1", role: "admin", kd_role: 11, nama: "Admin", email: "adm@x.id", status: true, username: "Admin1" },
    { id: "p1", role: "pengajar", kd_role: 33, nama: "Peng", email: "p@x.id", status: false, username: "peng" },
  ]);
  assert.equal(rows[0].status_aktif, true);
  assert.equal(rows[0].status_wb, null);
  assert.equal(rows[0].username, "admin1", "username dikecilkan");
  assert.equal(rows[1].status_aktif, false);
});

test("users: LULUS tanpa tahun_lulus dicatat sebagai issue", () => {
  const { issues } = transformUsers([
    { id: "w4", role: "wb", kd_role: 22, nama: "Lulus", email: "g@x.id", status: "LULUS", nomorInduk: "202610004" },
  ]);
  assert.ok(issues.some((i) => /LULUS tanpa tahun_lulus/.test(i.reason)));
});

test("users: kd_role tidak cocok dengan role dicatat", () => {
  const { issues } = transformUsers([
    { id: "x1", role: "pengajar", kd_role: 11, nama: "Salah", email: "s@x.id", status: true },
  ]);
  assert.ok(issues.some((i) => /kd_role 11/.test(i.reason)));
});

test("users: NIK ganda dikosongkan dan dicatat", () => {
  const { rows, issues } = transformUsers([
    { id: "w5", role: "wb", kd_role: 22, nama: "A", email: "a@x.id", status: "AKTIF", nomorInduk: "202610005", nik: "3271000000000009" },
    { id: "w6", role: "wb", kd_role: 22, nama: "B", email: "b@x.id", status: "AKTIF", nomorInduk: "202610006", nik: "3271000000000009" },
  ]);
  assert.equal(rows.find((r) => r.id === "w5").nik, "3271000000000009");
  assert.equal(rows.find((r) => r.id === "w6").nik, null);
  assert.ok(issues.some((i) => /NIK ganda/.test(i.reason)));
});

test("users: string kosong jadi null (nik, nomorInduk)", () => {
  const { rows } = transformUsers([
    { id: "a2", role: "admin", kd_role: 11, nama: "X", email: "x@x.id", status: true, nik: "   ", nomorInduk: "" },
  ]);
  assert.equal(rows[0].nik, null);
  assert.equal(rows[0].nomor_induk, null);
});

test("users: calon_wb mendapat registration_id dari id", () => {
  const { rows } = transformUsers([
    { id: "c1", role: "calon_wb", kd_role: 21, nama: "Calon", email: "c@x.id", status: true },
  ]);
  assert.equal(rows[0].registration_id, "c1");
  assert.equal(rows[0].status_aktif, true);
});

test("users: admins tanpa users dimigrasi sebagai admin dan dicatat", () => {
  const { rows, issues } = transformUsers([], [{ id: "adm9", email: "z@x.id", nama: "Z", username: "zz", role: "admin" }]);
  assert.equal(rows[0].role, "admin");
  assert.equal(rows[0].kd_role, 11);
  assert.ok(issues.some((i) => i.collection === "admins"));
});

test("users: nilai untuk kolom wajib selalu terisi (aman untuk NOT NULL)", () => {
  const { rows } = transformUsers([{ id: "z1", role: "admin", kd_role: 11, status: true }]);
  assert.equal(rows[0].nama, "Tanpa nama");
  assert.equal(rows[0].email, "z1@unknown.local");
});

test("presensi: lokasi dipecah, tanggal dan session kosong jadi null", () => {
  const { rows } = transformPresensi([
    { id: "p1", wbId: "w1", nama: "W", status: "Hadir", tanggal: "2026-11-23", recordedBy: "w1", sessionId: "s1", lokasi: { lat: -8.3, lng: 113.6 }, fotoBase64: "x", mode: "luring", createdAt: "2026-11-23T01:00:00.000Z" },
    { id: "p2", wbId: "w2", nama: "W2", status: "Izin", tanggal: "2026-11-20", recordedBy: "a1", sessionId: "", lokasi: null },
  ]);
  assert.equal(rows[0].lokasi_lat, -8.3);
  assert.equal(rows[0].lokasi_lng, 113.6);
  assert.equal(rows[1].session_id, null);
  assert.equal(rows[1].lokasi_lat, null);
  assert.equal(rows[1].tanggal, "2026-11-20");
});

test("class_sessions: tanggal dipotong ke YYYY-MM-DD, stopped/finalized ISO atau null", () => {
  const { rows } = transformClassSessions([
    { id: "s1_2026-11-23", scheduleId: "s1", namaMapel: "M", paket: "Paket A", hari: "Senin", tanggal: "2026-11-23", durasiMenit: 60, pengajarId: "p1", pengajarNama: "P", lokasi: { lat: 1, lng: 2 }, fotoBase64: "f", startedAt: "2026-11-23T01:00:00.000Z", stoppedAt: "2026-11-23T02:00:00.000Z" },
  ]);
  assert.equal(rows[0].stopped_at, "2026-11-23T02:00:00.000Z");
  assert.equal(rows[0].finalized_at, null);
  assert.equal(rows[0].tanggal, "2026-11-23");
});

test("registrations: jsonb dipertahankan, tanggal lahir jadi date, deadline wajib ISO", () => {
  const { rows } = transformRegistrations([
    { id: "r1", status: "LUNAS", namaLengkap: "Calon", email: "C@X.ID", noHp: "0812", nik: "3271000000000010", nisn: "", tempatLahir: "Jember", tanggalLahir: "2000-01-02", jenisKelamin: "L", alamat: "Jl", deadlineAt: "2026-12-01T00:00:00.000Z", paymentProof: { base64: "abc", uploadedAt: "2026-11-30T00:00:00.000Z" }, program: "Paket A" },
  ]);
  assert.deepEqual(rows[0].payment_proof.base64, "abc");
  assert.equal(rows[0].tanggal_lahir, "2000-01-02");
  assert.equal(rows[0].email, "c@x.id");
  assert.equal(rows[0].program, "Paket A");
});

test("audit: timestamp -> occurred_at, performed_by tetap teks", () => {
  const { rows } = transformAuditLogs([
    { id: "l1", action: "LOGIN", module: "AUTH", targetId: "u1", targetType: "wb", performedBy: "u1", performedByName: "U", performedByEmail: "u@x.id", timestamp: "2026-11-30T00:00:00.000Z", metadata: { source: "web" } },
  ]);
  assert.equal(rows[0].occurred_at, "2026-11-30T00:00:00.000Z");
  assert.equal(rows[0].target_id, "u1");
  assert.equal(rows[0].performed_by, "u1");
});

test("notification_reads: id dokumen jadi user_id", () => {
  const { rows } = transformNotificationReads([{ id: "u9", lastSeenAt: "2026-11-30T00:00:00.000Z" }]);
  assert.deepEqual(rows[0], { user_id: "u9", last_seen_at: "2026-11-30T00:00:00.000Z" });
});

test("mail: tidak dikirim ulang (status failed + catatan)", () => {
  const { rows } = transformMail([{ id: "m1", to: "a@b.id", message: { subject: "S", html: "H" } }]);
  assert.equal(rows[0].status, "failed");
  assert.match(rows[0].last_error, /tidak dikirim ulang/);
});

test("auditWbNik: indeks tanpa pemilik dicatat", () => {
  const issues = auditWbNik([{ id: "3271000000000077", uid: "x" }], []);
  assert.equal(issues.length, 1);
});

test("uuidFromId: format uuid, deterministik, beda untuk ID beda", () => {
  const a = uuidFromId("abc123");
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.equal(uuidFromId("abc123"), a);
  assert.notEqual(uuidFromId("abc124"), a);
});

test("mail: id Firestore diubah jadi uuid valid", () => {
  const { rows } = transformMail([{ id: "eCaGa1YflWKB89BAEwVX", to: "a@b.id", message: { subject: "S", html: "H" } }]);
  assert.match(rows[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});

test("subjects: mapel ganda yang sudah diputuskan dibuang, yang lain tetap", () => {
  const { rows } = transformSubjects([
    { id: "X9JZRAGhasjsWG52fFAU", nama: "BAHASA INDONESIA", paket: "Paket C", kode: "C11" },
    { id: "7CzxUvINwqniwUvQH1OI", nama: "BAHASA INDONESIA", paket: "Paket C", kode: "C02" },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "7CzxUvINwqniwUvQH1OI");
});

console.log(results.join("\n"));
console.log(process.exitCode ? "ADA YANG GAGAL" : "SEMUA LULUS");
