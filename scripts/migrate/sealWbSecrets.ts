// Ubah dokumen wbSecrets (plaintext) jadi baris wb_secrets (terenkripsi).
// Dipakai export-wb-secrets.ts. Fungsi ini tidak menulis ke disk.
import { encryptWbSecret, type KeyMap } from '../../supabase/functions/_shared/wbSecret.ts';

export type SecretDoc = { id: string; pwd?: unknown };
export type SecretRow = { user_id: string; ciphertext: string; key_version: number };

export async function sealWbSecretRows(
  docs: SecretDoc[],
  keys: KeyMap,
  current: number,
): Promise<{ rows: SecretRow[]; skipped: { id: string; reason: string }[] }> {
  const rows: SecretRow[] = [];
  const skipped: { id: string; reason: string }[] = [];
  for (const doc of docs) {
    // Syarat sama dengan CHECK di wb_secrets dan aturan rules lama (pwd 6..64 karakter).
    if (typeof doc.pwd !== 'string' || doc.pwd.length < 6 || doc.pwd.length > 64) {
      skipped.push({ id: doc.id, reason: 'pwd kosong atau di luar 6..64 karakter' });
      continue;
    }
    const sealed = await encryptWbSecret(doc.pwd, doc.id, current, keys);
    rows.push({ user_id: doc.id, ciphertext: sealed.ciphertext, key_version: sealed.keyVersion });
  }
  return { rows, skipped };
}
