// Ekspor wbSecrets dari Firestore, langsung dienkripsi. Plaintext hanya ada di memori
// dan tidak pernah ditulis ke disk. Hasil: scripts/migrate/out/wb_secrets.json (ciphertext).
//
// Jalankan di mesin lokal (JANGAN di-commit):
//   GOOGLE_APPLICATION_CREDENTIALS=/path/serviceAccount.json \
//   WB_SECRET_KEY_V1=<base64 32 byte> WB_SECRET_CURRENT_VERSION=1 \
//   node --experimental-strip-types scripts/migrate/export-wb-secrets.ts
//
// Kunci harus sama dengan kunci yang dipasang di Supabase secrets untuk Edge Function.

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { KeyMap } from '../../supabase/functions/_shared/wbSecret.ts';
import { sealWbSecretRows } from './sealWbSecrets.ts';

function loadKeys(): { keys: KeyMap; current: number } {
  const keys: KeyMap = {};
  for (const [name, value] of Object.entries(process.env)) {
    const m = /^WB_SECRET_KEY_V(\d+)$/.exec(name);
    if (m && value) keys[Number(m[1])] = value;
  }
  const current = Number(process.env.WB_SECRET_CURRENT_VERSION);
  if (!keys[current]) throw new Error('WB_SECRET_CURRENT_VERSION tidak punya WB_SECRET_KEY_V<n> yang sesuai');
  return { keys, current };
}

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, 'out');

initializeApp({ credential: applicationDefault() });
const snap = await getFirestore().collection('wbSecrets').get();
const docs = snap.docs.map((d) => ({ id: d.id, pwd: d.data().pwd as unknown }));

const { keys, current } = loadKeys();
const { rows, skipped } = await sealWbSecretRows(docs, keys, current);

await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'wb_secrets.json'), JSON.stringify(rows, null, 2));

console.log(`wbSecrets di Firestore : ${docs.length}`);
console.log(`dienkripsi (versi ${current}): ${rows.length}`);
for (const s of skipped) console.log(`dilewati ${s.id}: ${s.reason}`);
console.log(`Hasil: ${path.join(OUT, 'wb_secrets.json')}`);
