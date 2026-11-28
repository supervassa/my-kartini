// Uji pengubahan wbSecrets -> wb_secrets terenkripsi. Jalankan dari root repo:
//   node --experimental-strip-types scripts/migrate/sealWbSecrets.test.ts
import assert from 'node:assert/strict';
import { decryptWbSecret, type KeyMap } from '../../supabase/functions/_shared/wbSecret.ts';
import { sealWbSecretRows } from './sealWbSecrets.ts';

const keys: KeyMap = { 1: btoa(String.fromCharCode(...new Uint8Array(32).fill(5))) };

const docs = [
  { id: 'fbWb1', pwd: 'melati-427' },
  { id: 'fbWb2', pwd: 'mawar-835' },
  { id: 'fbWb3', pwd: 'abc' },          // terlalu pendek
  { id: 'fbWb4' },                      // tanpa pwd
  { id: 'fbWb5', pwd: 12345678 },       // bukan string
];

const { rows, skipped } = await sealWbSecretRows(docs, keys, 1);

assert.equal(rows.length, 2, 'dua baris valid');
assert.deepEqual(skipped.map((s) => s.id), ['fbWb3', 'fbWb4', 'fbWb5']);
assert.ok(rows.every((r) => r.key_version === 1));
assert.ok(rows.every((r) => !JSON.stringify(rows).includes('melati-427')), 'plaintext tidak ada di output');

// Tiap baris hanya bisa dibuka dengan user_id-nya sendiri (AAD).
assert.equal(await decryptWbSecret(rows[0].ciphertext, 'fbWb1', 1, keys), 'melati-427');
assert.equal(await decryptWbSecret(rows[1].ciphertext, 'fbWb2', 1, keys), 'mawar-835');
await assert.rejects(decryptWbSecret(rows[0].ciphertext, 'fbWb2', 1, keys));

console.log('PASS sealWbSecrets');
console.log('SEMUA LULUS');
