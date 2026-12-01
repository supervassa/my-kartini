// Uji encoder CSV. Jalankan dari root repo:
//   node scripts/migrate/csv.test.mjs
import assert from "node:assert/strict";
import { encodeCell, toCsv } from "./csv.mjs";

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

test("null dan undefined jadi sel kosong (NULL)", () => {
  assert.equal(encodeCell(null), "");
  assert.equal(encodeCell(undefined), "");
});

test("string kosong jadi dua kutip, beda dari NULL", () => {
  assert.equal(encodeCell(""), '""');
});

test("koma, kutip, dan baris baru dibungkus kutip", () => {
  assert.equal(encodeCell("a,b"), '"a,b"');
  assert.equal(encodeCell('say "hi"'), '"say ""hi"""');
  assert.equal(encodeCell("baris1\nbaris2"), '"baris1\nbaris2"');
});

test("array jadi literal Postgres {\"a\",\"b\"} lalu dibungkus CSV", () => {
  assert.equal(encodeCell(["Senin", "Rabu"]), '"{""Senin"",""Rabu""}"');
});

test("objek jadi JSON lalu dibungkus CSV", () => {
  assert.equal(encodeCell({ x: 1 }), '"{""x"":1}"');
});

test("angka dan boolean jadi teks biasa", () => {
  assert.equal(encodeCell(150000), "150000");
  assert.equal(encodeCell(false), "false");
});

test("toCsv: header gabungan semua kunci, baris kurang kolom jadi kosong", () => {
  const csv = toCsv([
    { id: "a", nama: "Satu" },
    { id: "b", catatan: "x,y" },
  ]);
  assert.equal(csv, 'id,nama,catatan\na,Satu,\nb,,"x,y"\n');
});

test("toCsv: tanpa baris hanya menulis header kosong", () => {
  assert.equal(toCsv([]), "\n");
});

console.log(results.join("\n"));
console.log(process.exitCode ? "ADA YANG GAGAL" : "SEMUA LULUS");
