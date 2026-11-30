// Pemanggil Edge Function. Kalau gagal, error punya `code` (dari field `error` di respons)
// dan `message` yang sudah dalam bahasa Indonesia.
import { supabase } from "../config/supabase.js";

export async function invokeEdge(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let payload = null;
    try {
      payload = await error.context?.json?.();
    } catch {
      // Respons bukan JSON: pakai pesan error bawaan.
    }
    const err = new Error(payload?.message || payload?.error || error.message || "Permintaan gagal");
    err.code = payload?.error ?? null;
    err.cause = error;
    throw err;
  }
  return data;
}
