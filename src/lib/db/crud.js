// Helper akses tabel. Semua lewat supabase-js, jadi RLS database yang membatasi akses.
import { supabase } from "../../config/supabase.js";
import { decodeRow, decodeRows, encodeRow, pkOf, withNewId } from "./mappers.js";

const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export async function getRow(table, id) {
  const data = unwrap(
    await supabase.from(table).select("*").eq(pkOf(table), id).maybeSingle(),
  );
  return decodeRow(table, data);
}

// `build` menerima query awal (select *) dan mengembalikan query yang sudah difilter/diurutkan.
export async function listRows(table, build = (q) => q) {
  const data = unwrap(await build(supabase.from(table).select("*")));
  return decodeRows(table, data);
}

// Insert tanpa mengambil ulang baris secara default. Banyak tabel tidak boleh dibaca
// oleh pembuatnya (misalnya audit_logs hanya boleh dibaca superadmin).
// Kembalikan { select: true } hanya jika baris hasil insert memang dibaca UI.
export async function insertRow(table, obj, { select = false } = {}) {
  const withId = withNewId(table, obj);
  const row = encodeRow(table, withId);
  if (!select) {
    unwrap(await supabase.from(table).insert(row));
    return decodeRow(table, { ...row, [pkOf(table)]: row[pkOf(table)] });
  }
  const data = unwrap(await supabase.from(table).insert(row).select("*").single());
  return decodeRow(table, data);
}

export async function updateRow(table, id, patch) {
  const row = encodeRow(table, patch);
  unwrap(await supabase.from(table).update(row).eq(pkOf(table), id));
}

export async function deleteRow(table, id) {
  unwrap(await supabase.from(table).delete().eq(pkOf(table), id));
}

export { unwrap };

// Insert atau ganti baris berdasarkan primary key (padanan setDoc tanpa merge).
export async function upsertRow(table, obj) {
  const row = encodeRow(table, obj);
  unwrap(await supabase.from(table).upsert(row, { onConflict: pkOf(table) }));
}
