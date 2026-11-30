// Memuat kunci enkripsi password dari Supabase secrets (WB_SECRET_KEY_V<n>).
// Dipakai wb-secret dan admin-users.
import type { KeyMap } from './wbSecret.ts';

export function loadKeys(): { keys: KeyMap; current: number } {
  const keys: KeyMap = {};
  for (const [name, value] of Object.entries(Deno.env.toObject())) {
    const m = /^WB_SECRET_KEY_V(\d+)$/.exec(name);
    if (m && value) keys[Number(m[1])] = value;
  }
  const current = Number(Deno.env.get('WB_SECRET_CURRENT_VERSION'));
  if (!keys[current]) {
    throw new Error('WB_SECRET_CURRENT_VERSION tidak punya WB_SECRET_KEY_V<n> yang sesuai');
  }
  return { keys, current };
}
