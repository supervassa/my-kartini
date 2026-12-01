// Uji jadwal pendaftaran. Jalankan dari root repo:
//   node supabase/functions/_shared/periodePendaftaran.test.js
/* global process */
import assert from "node:assert/strict";
import {
  hariIniWib,
  isPeriodeValid,
  statusPendaftaran,
} from "./periodePendaftaran.js";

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

const periode = { opensOn: "2026-12-01", closesOn: "2026-12-10" };

test("hariIniWib memakai WIB, bukan zona UTC", () => {
  // 16:30 UTC = 23:30 WIB, tanggal WIB masih 1 Desember.
  assert.equal(hariIniWib(new Date("2026-12-01T16:30:00Z")), "2026-12-01");
  // 17:30 UTC = 00:30 WIB tanggal 2 Desember.
  assert.equal(hariIniWib(new Date("2026-12-01T17:30:00Z")), "2026-12-02");
});

test("sebelum tanggal buka: belum-buka", () => {
  assert.equal(statusPendaftaran(periode, "2026-11-30"), "belum-buka");
});

test("hari buka dan tutup termasuk rentang: buka", () => {
  assert.equal(statusPendaftaran(periode, "2026-12-01"), "buka");
  assert.equal(statusPendaftaran(periode, "2026-12-05"), "buka");
  assert.equal(statusPendaftaran(periode, "2026-12-10"), "buka");
});

test("sesudah tanggal tutup: ditutup", () => {
  assert.equal(statusPendaftaran(periode, "2026-12-11"), "ditutup");
  assert.equal(statusPendaftaran(periode, "2027-01-01"), "ditutup");
});

test("tanpa periode: belum-diatur", () => {
  assert.equal(statusPendaftaran(null, "2026-12-05"), "belum-diatur");
  assert.equal(statusPendaftaran({ opensOn: "", closesOn: "" }, "2026-12-05"), "belum-diatur");
});

test("periode valid: tanggal lengkap dan tutup >= buka", () => {
  assert.equal(isPeriodeValid("2026-12-01", "2026-12-10"), true);
  assert.equal(isPeriodeValid("2026-12-10", "2026-12-10"), true);
  assert.equal(isPeriodeValid("2026-12-10", "2026-12-01"), false);
  assert.equal(isPeriodeValid("", "2026-12-10"), false);
  assert.equal(isPeriodeValid("2026-13-01", "2026-12-10"), false);
});

console.log(results.join("\n"));
