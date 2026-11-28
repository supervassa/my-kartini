// Enkripsi password WB (AES-256-GCM) dan pembuat password.
// Dipakai Edge Function wb-secret. Hanya memakai Web Crypto, jadi jalan di Deno
// (Supabase Edge Functions) maupun Node 22 (uji).
//
// Format ciphertext: base64( iv(12 byte) || ciphertext || tag(16 byte) ).
// AAD = "wb_secrets:<userId>", jadi ciphertext terikat ke satu user. Menyalin
// ciphertext ke baris user lain akan gagal didekripsi.

const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

const enc = new TextEncoder();
const dec = new TextDecoder();

// versi kunci -> kunci base64 (32 byte)
export type KeyMap = Record<number, string>;

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function importKey(keys: KeyMap, version: number): Promise<CryptoKey> {
  const b64 = keys[version];
  if (!b64) throw new Error(`kunci versi ${version} tidak tersedia`);
  const raw = b64ToBytes(b64);
  if (raw.length !== KEY_BYTES) throw new Error(`kunci versi ${version} harus ${KEY_BYTES} byte`);
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

function additionalData(userId: string): Uint8Array {
  return enc.encode(`wb_secrets:${userId}`);
}

export async function encryptWbSecret(
  plain: string,
  userId: string,
  version: number,
  keys: KeyMap,
): Promise<{ ciphertext: string; keyVersion: number }> {
  const key = await importKey(keys, version);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: additionalData(userId) },
      key,
      enc.encode(plain),
    ),
  );
  const packed = new Uint8Array(IV_BYTES + ct.length);
  packed.set(iv, 0);
  packed.set(ct, IV_BYTES);
  return { ciphertext: bytesToB64(packed), keyVersion: version };
}

export async function decryptWbSecret(
  ciphertext: string,
  userId: string,
  version: number,
  keys: KeyMap,
): Promise<string> {
  const key = await importKey(keys, version);
  const packed = b64ToBytes(ciphertext);
  if (packed.length < IV_BYTES + TAG_BYTES) throw new Error('ciphertext tidak valid');
  const iv = packed.slice(0, IV_BYTES);
  const ct = packed.slice(IV_BYTES);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: additionalData(userId) },
    key,
    ct,
  );
  return dec.decode(pt);
}

// Sama dengan generateWbPassword() di src/utils/wbLogin.js. Jika daftar kata
// diubah, ubah keduanya.
const KATA_PASSWORD = [
  'melati', 'mawar', 'dahlia', 'teratai', 'kenanga',
  'cempaka', 'anggrek', 'bakung', 'seruni', 'flamboyan',
  'kamboja', 'sedap', 'kecubung', 'wijaya', 'nusa',
];

function randomInt(max: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] % max;
}

export function generateWbPassword(): string {
  const kata = KATA_PASSWORD[randomInt(KATA_PASSWORD.length)];
  let digits = '';
  for (let i = 0; i < 3; i++) digits += String(2 + randomInt(8));
  return `${kata}-${digits}`;
}
