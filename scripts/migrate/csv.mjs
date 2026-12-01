// Encoder CSV untuk hasil transformasi. Formatnya bisa dibaca COPY ... CSV (psql \copy)
// dan impor CSV Supabase Table Editor.
//
// Aturan:
// - null / undefined -> sel kosong tanpa tanda kutip (NULL di database).
// - "" (string kosong) -> "" (dua tanda kutip), supaya tidak tertukar dengan NULL.
// - array -> literal array Postgres, mis. {"a","b"}.
// - objek (jsonb) -> JSON, mis. {"x":1}.
// - angka dan boolean -> teks biasa.
// - Sel yang memuat koma, kutip, atau baris baru dibungkus kutip, kutip di dalamnya digandakan.

export function encodeCell(value) {
  if (value === null || value === undefined) return "";
  let text;
  if (typeof value === "boolean" || typeof value === "number") {
    text = String(value);
  } else if (Array.isArray(value)) {
    const items = value.map((v) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`);
    text = `{${items.join(",")}}`;
  } else if (typeof value === "object") {
    text = JSON.stringify(value);
  } else {
    text = String(value);
  }
  if (text === "") return '""';
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

// Kolom = gabungan semua kunci baris, dalam urutan kemunculan pertama.
// Kunci yang tidak ada di sebuah baris ditulis sebagai NULL (sel kosong).
export function toCsv(rows) {
  const cols = [];
  const seen = new Set();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push(key);
      }
    }
  }
  const lines = [cols.join(",")];
  for (const row of rows) {
    lines.push(cols.map((c) => encodeCell(row[c])).join(","));
  }
  return `${lines.join("\n")}\n`;
}
