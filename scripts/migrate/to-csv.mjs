// Ekspor hasil transformasi ke CSV per tabel: scripts/migrate/out/csv/<tabel>.csv
//
// Gunanya: memeriksa data di spreadsheet, menyimpan cadangan yang bisa dibaca manusia,
// atau memuat tabel data ke Supabase lewat psql \copy.
//
// Batasan penting:
// - Kolom auth_id di users kosong. Akun login hanya dibuat oleh import-supabase.mjs --apply.
//   Jadi CSV users TIDAK cukup untuk membuat akun login.
// - Kolom dengan DEFAULT database (created_at, updated_at) kosong kalau data ekspor tidak punya nilainya.
//   Di CSV itu jadi NULL, bukan default. Impor lewat API (--apply) tidak punya masalah ini.
//
//   node scripts/migrate/to-csv.mjs
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { IMPORT_ORDER } from "./transform.mjs";
import { loadTables } from "./load-tables.mjs";
import { toCsv } from "./csv.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "out");
const DIR = path.join(OUT, "csv");

const { tables, issues } = await loadTables(OUT, () => {});
await mkdir(DIR, { recursive: true });

// Tabel yang punya created_at dengan DEFAULT di skema (lihat catatan di atas).
const HAS_CREATED_AT = new Set(["users", "subjects", "schedules", "tugas", "news", "invoices", "registrations", "presensi", "notifications"]);

for (const name of IMPORT_ORDER) {
  const rows = tables[name] ?? [];
  await writeFile(path.join(DIR, `${name}.csv`), toCsv(rows));
  const missingCreated = HAS_CREATED_AT.has(name) ? rows.filter((r) => r.created_at === undefined).length : 0;
  console.log(`${name}: ${rows.length} baris${missingCreated ? ` (${missingCreated} tanpa created_at)` : ""}`);
}

console.log(`\nIsu data (lihat out/import-report.json): ${issues.length}`);
console.log(`Hasil: ${DIR}`);
