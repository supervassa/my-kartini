// Uji modul enkripsi. Jalankan dari root repo:
//   node --experimental-strip-types supabase/functions/_shared/wbSecret.test.ts
import assert from 'node:assert/strict';
import {
  decryptWbSecret,
  encryptWbSecret,
  generateWbPassword,
  type KeyMap,
} from './wbSecret.ts';

const keyV1 = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const keyV2 = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));
const keys: KeyMap = { 1: keyV1, 2: keyV2 };
const USER = 'fbWb1';
const PLAIN = 'melati-427';

async function run(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.log(`FAIL ${name}: ${(err as Error).message}`);
    process.exitCode = 1;
  }
}

await run('roundtrip', async () => {
  const { ciphertext, keyVersion } = await encryptWbSecret(PLAIN, USER, 1, keys);
  assert.equal(keyVersion, 1);
  assert.equal(await decryptWbSecret(ciphertext, USER, 1, keys), PLAIN);
});

await run('ciphertext tidak memuat plaintext', async () => {
  const { ciphertext } = await encryptWbSecret(PLAIN, USER, 1, keys);
  assert.ok(!ciphertext.includes(PLAIN));
  assert.ok(!atob(ciphertext).includes(PLAIN));
});

await run('IV acak: dua enkripsi plaintext sama menghasilkan ciphertext berbeda', async () => {
  const a = await encryptWbSecret(PLAIN, USER, 1, keys);
  const b = await encryptWbSecret(PLAIN, USER, 1, keys);
  assert.notEqual(a.ciphertext, b.ciphertext);
});

await run('ciphertext disalin ke user lain gagal (AAD)', async () => {
  const { ciphertext } = await encryptWbSecret(PLAIN, USER, 1, keys);
  await assert.rejects(decryptWbSecret(ciphertext, 'fbWb2', 1, keys));
});

await run('ciphertext yang diubah satu bit gagal (GCM)', async () => {
  const { ciphertext } = await encryptWbSecret(PLAIN, USER, 1, keys);
  const bytes = Uint8Array.from(atob(ciphertext), (c) => c.charCodeAt(0));
  bytes[bytes.length - 1] ^= 0x01;
  const tampered = btoa(String.fromCharCode(...bytes));
  await assert.rejects(decryptWbSecret(tampered, USER, 1, keys));
});

await run('kunci salah gagal', async () => {
  const { ciphertext } = await encryptWbSecret(PLAIN, USER, 1, keys);
  const wrong: KeyMap = { 1: btoa(String.fromCharCode(...new Uint8Array(32).fill(1))) };
  await assert.rejects(decryptWbSecret(ciphertext, USER, 1, wrong));
});

await run('rotasi: data versi 1 tetap terbaca saat versi 2 aktif', async () => {
  const old = await encryptWbSecret(PLAIN, USER, 1, keys);
  const fresh = await encryptWbSecret('ombak-832', USER, 2, keys);
  assert.equal(fresh.keyVersion, 2);
  assert.equal(await decryptWbSecret(old.ciphertext, USER, old.keyVersion, keys), PLAIN);
  assert.equal(await decryptWbSecret(fresh.ciphertext, USER, fresh.keyVersion, keys), 'ombak-832');
});

await run('versi kunci tidak ada: error jelas', async () => {
  await assert.rejects(encryptWbSecret(PLAIN, USER, 3, keys), /versi 3 tidak tersedia/);
});

await run('kunci bukan 32 byte ditolak', async () => {
  const short: KeyMap = { 1: btoa('pendek') };
  await assert.rejects(encryptWbSecret(PLAIN, USER, 1, short), /harus 32 byte/);
});

await run('generateWbPassword: format kata-ddd, digit 2..9, panjang >= 6', () => {
  for (let i = 0; i < 500; i++) {
    const p = generateWbPassword();
    assert.match(p, /^[a-z]+-[2-9]{3}$/);
    assert.ok(p.length >= 6 && p.length <= 64);
  }
});

console.log(process.exitCode ? 'ADA YANG GAGAL' : 'SEMUA LULUS');
