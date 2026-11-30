// Uji penerjemah baris <-> objek UI. Jalankan dari root repo:
//   node src/lib/db/mappers.test.js
/* global process */
import assert from "node:assert/strict";
import {
  Ts,
  appToRow,
  decodeRow,
  encodeRow,
  reviveValue,
  rowToApp,
  withNewId,
} from "./mappers.js";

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

test("camelCase <-> snake_case, kd_role tetap", () => {
  assert.deepEqual(appToRow({ wbId: "a", createdAt: "x", kd_role: 22 }), {
    wb_id: "a",
    created_at: "x",
    kd_role: 22,
  });
  assert.deepEqual(rowToApp({ wb_id: "a", kd_role: 22 }), { wbId: "a", kd_role: 22 });
});

test("ISO timestamp dari Postgres menjadi Ts yang punya toMillis dan toDate", () => {
  const ts = reviveValue("2026-11-30T07:12:33.123456+00:00");
  assert.ok(ts instanceof Ts);
  assert.equal(ts.toMillis(), Date.parse("2026-11-30T07:12:33.123Z"));
  assert.equal(ts.toDate().toISOString(), "2026-11-30T07:12:33.123Z");
  assert.equal(ts.seconds * 1000 + 123, ts.toMillis());
});

test("mikrodetik (6 digit) dipotong ke milidetik agar aman di Safari", () => {
  const ts = reviveValue("2026-11-30T07:12:33.123456+00:00");
  assert.equal(ts.toMillis(), Date.parse("2026-11-30T07:12:33.123Z"));
  assert.ok(!Number.isNaN(ts.toMillis()));
});

test("tanggal date (YYYY-MM-DD) tetap string", () => {
  assert.equal(reviveValue("2026-11-30"), "2026-11-30");
});

test("Ts di dalam jsonb ikut diubah (paymentProof.uploadedAt)", () => {
  const row = { payment_proof: { base64: "x", uploadedAt: "2026-11-30T00:00:00Z" } };
  const app = rowToApp(row);
  assert.ok(app.paymentProof.uploadedAt.toMillis);
});

test("Date dan Ts di objek ditulis sebagai ISO", () => {
  const row = appToRow({ deadlineAt: new Ts(0), startedAt: new Date(0) });
  assert.equal(row.deadline_at, "1970-01-01T00:00:00.000Z");
  assert.equal(row.started_at, "1970-01-01T00:00:00.000Z");
});

test("users: status WB dari status_wb, staf dari status_aktif", () => {
  const wb = decodeRow("users", { id: "w", role: "wb", status_wb: "AKTIF", status_aktif: null });
  assert.equal(wb.status, "AKTIF");
  const staf = decodeRow("users", { id: "a", role: "admin", status_wb: null, status_aktif: false });
  assert.equal(staf.status, false);
});

test("users: status string ditulis ke status_wb, boolean ke status_aktif", () => {
  assert.deepEqual(encodeRow("users", { status: "LULUS" }), { status_wb: "LULUS" });
  assert.deepEqual(encodeRow("users", { status: true }), { status_aktif: true });
  assert.deepEqual(encodeRow("users", { noHp: "0812" }), { no_hp: "0812" });
});

test("presensi: lokasi {lat,lng} <-> lokasi_lat/lokasi_lng", () => {
  const row = { id: "p", lokasi_lat: -8.3, lokasi_lng: 113.6 };
  assert.deepEqual(decodeRow("presensi", row).lokasi, { lat: -8.3, lng: 113.6 });
  assert.equal(decodeRow("presensi", { id: "q", lokasi_lat: null, lokasi_lng: null }).lokasi, null);
  assert.deepEqual(encodeRow("presensi", { lokasi: { lat: 1, lng: 2 } }), {
    lokasi_lat: 1,
    lokasi_lng: 2,
  });
});

test("audit_logs: occurred_at dibaca sebagai timestamp, ditulis balik ke occurred_at", () => {
  const app = decodeRow("audit_logs", {
    id: "l",
    performed_by: "u",
    occurred_at: "2026-11-30T00:00:00Z",
  });
  assert.equal(app.performedBy, "u");
  assert.equal(app.timestamp.toMillis(), Date.parse("2026-11-30T00:00:00Z"));
  const row = encodeRow("audit_logs", { performedBy: "u", timestamp: new Date(0) });
  assert.deepEqual(row, { performed_by: "u", occurred_at: "1970-01-01T00:00:00.000Z" });
});

test("notification_reads dan wb_photos: user_id dibaca sebagai id", () => {
  assert.equal(decodeRow("notification_reads", { user_id: "u1", last_seen_at: "x" }).id, "u1");
  assert.deepEqual(encodeRow("wb_photos", { id: "u2", base64: "b" }), {
    user_id: "u2",
    base64: "b",
  });
});

test("mail_outbox: format { to, message:{subject, html} } ke kolom tabel", () => {
  assert.deepEqual(
    encodeRow("mail_outbox", { to: "a@b.id", message: { subject: "S", html: "<p>H</p>" } }),
    { to_email: "a@b.id", subject: "S", html: "<p>H</p>" },
  );
});

test("withNewId: isi id untuk tabel pk teks, tidak untuk user_id", () => {
  assert.ok(withNewId("subjects", { nama: "x" }).id);
  assert.equal(withNewId("subjects", { id: "keep" }).id, "keep");
  assert.equal(withNewId("wb_photos", { base64: "x" }).id, undefined);
});

test("tabel tanpa codec melempar error jelas", () => {
  assert.throws(() => decodeRow("tidak_ada", {}), /belum punya codec/);
});

console.log(results.join("\n"));
console.log(process.exitCode ? "ADA YANG GAGAL" : "SEMUA LULUS");
