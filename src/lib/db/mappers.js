// Penerjemah antara baris Postgres (snake_case) dan bentuk objek yang dipakai UI (camelCase).
// Dengan ini komponen tetap membaca field yang sama seperti sebelumnya (misalnya `wbId`,
// `startedAt`, `lokasi.lat`), walaupun kolomnya di database berbeda.
//
// Timestamp: UI memanggil `.toMillis()` dan `.toDate()` seperti Firestore Timestamp.
// Kelas Ts di bawah meniru itu, jadi kode lama tidak perlu diubah.

export class Ts {
  constructor(ms) {
    this._ms = ms;
    this.seconds = Math.floor(ms / 1000);
    this.nanoseconds = (ms % 1000) * 1e6;
  }
  toMillis() {
    return this._ms;
  }
  toDate() {
    return new Date(this._ms);
  }
  valueOf() {
    return this._ms;
  }
}

// Waktu sekarang sebagai string ISO, untuk dikirim ke Postgres.
export const nowIso = () => new Date().toISOString();

// Kolom ini tetap snake_case di UI (dipakai di rules dan kode lama).
const KEEP_SNAKE = new Set(["kd_role"]);

export const camelKey = (key) =>
  KEEP_SNAKE.has(key) ? key : key.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());

export const snakeKey = (key) =>
  KEEP_SNAKE.has(key) ? key : key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

const isPlainObject = (v) =>
  v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

// String ISO dari Postgres -> Ts. Berlaku juga untuk nilai di dalam jsonb.
// Tanggal saja ("2026-11-30") tetap string, karena kolom `date` dipakai sebagai string.
// Postgres bisa mengirim mikrodetik (6 digit). Safari hanya menerima milidetik,
// jadi pecahan detik dipotong ke 3 digit sebelum diurai.
const isoToMs = (iso) => Date.parse(iso.replace(/(\.\d{3})\d+/, "$1"));

export function reviveValue(value) {
  if (typeof value === "string" && ISO_RE.test(value)) return new Ts(isoToMs(value));
  if (Array.isArray(value)) return value.map(reviveValue);
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, reviveValue(v)]));
  }
  return value;
}

// Date / Ts -> string ISO. Berlaku juga untuk nilai di dalam jsonb.
export function plainify(value) {
  if (value instanceof Ts) return new Date(value.toMillis()).toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plainify);
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainify(v)]));
  }
  return value;
}

// Baris snake_case -> objek camelCase (kunci level atas saja).
export function rowToApp(row) {
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[camelKey(key)] = reviveValue(value);
  }
  return out;
}

// Objek camelCase -> baris snake_case (kunci level atas saja). `undefined` dilewati.
export function appToRow(obj) {
  const out = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    out[snakeKey(key)] = plainify(value);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Aturan per tabel
// ---------------------------------------------------------------------------

// users: status WB ada di status_wb (teks), status staf/pengajar/calon di status_aktif (boolean).
// UI cukup membaca satu field `status`.
function userFromRow(row) {
  const obj = rowToApp(row);
  obj.status = row.role === "wb" ? row.status_wb : row.status_aktif;
  delete obj.statusAktif;
  delete obj.statusWb;
  return obj;
}

function userToRow(obj) {
  const { status, ...rest } = obj;
  const out = appToRow(rest);
  if (status !== undefined) {
    if (typeof status === "string") out.status_wb = status;
    else out.status_aktif = status;
  }
  return out;
}

// class_sessions dan presensi: lokasi {lat,lng} disimpan di dua kolom.
function lokasiFromRow(row) {
  const obj = rowToApp(row);
  obj.lokasi = row.lokasi_lat == null ? null : { lat: row.lokasi_lat, lng: row.lokasi_lng };
  delete obj.lokasiLat;
  delete obj.lokasiLng;
  return obj;
}

function lokasiToRow(obj) {
  const { lokasi, ...rest } = obj;
  const out = appToRow(rest);
  if (lokasi !== undefined) {
    out.lokasi_lat = lokasi?.lat ?? null;
    out.lokasi_lng = lokasi?.lng ?? null;
  }
  return out;
}

// audit_logs: kolom occurred_at dipakai UI sebagai `timestamp` (seperti sebelumnya).
function auditFromRow(row) {
  const obj = rowToApp(row);
  obj.timestamp = obj.occurredAt;
  delete obj.occurredAt;
  return obj;
}

function auditToRow(obj) {
  const { timestamp, ...rest } = obj;
  const out = appToRow(rest);
  if (timestamp !== undefined) out.occurred_at = plainify(timestamp);
  return out;
}

// Tabel dengan primary key bukan `id` (notification_reads, wb_photos): UI memakai `id` = uid.
const pkAsId = (pkCol) => ({
  fromRow(row) {
    const obj = rowToApp(row);
    obj.id = row[pkCol];
    delete obj[camelKey(pkCol)];
    return obj;
  },
  toRow(obj) {
    const { id, ...rest } = obj;
    const out = appToRow(rest);
    if (id !== undefined) out[pkCol] = id;
    return out;
  },
});

// mail_outbox: UI mengirim { to, message: { subject, html } } (format Firebase Trigger Email).
function mailToRow(obj) {
  return {
    to_email: obj.to,
    subject: obj.message?.subject ?? "",
    html: obj.message?.html ?? "",
  };
}

const CODECS = {
  users: { pk: "id", fromRow: userFromRow, toRow: userToRow },
  subjects: { pk: "id" },
  schedules: { pk: "id" },
  tugas: { pk: "id" },
  news: { pk: "id" },
  invoices: { pk: "id" },
  registrations: { pk: "id" },
  registration_periods: { pk: "id" },
  notifications: { pk: "id" },
  class_sessions: { pk: "id", fromRow: lokasiFromRow, toRow: lokasiToRow },
  presensi: { pk: "id", fromRow: lokasiFromRow, toRow: lokasiToRow },
  audit_logs: { pk: "id", fromRow: auditFromRow, toRow: auditToRow },
  notification_reads: { pk: "user_id", ...pkAsId("user_id") },
  wb_photos: { pk: "user_id", ...pkAsId("user_id") },
  mail_outbox: { pk: "id", toRow: mailToRow },
};

const codecOf = (table) => {
  const codec = CODECS[table];
  if (!codec) throw new Error(`Tabel "${table}" belum punya codec`);
  return codec;
};

export const pkOf = (table) => codecOf(table).pk;

export function decodeRow(table, row) {
  if (row == null) return null;
  const { fromRow } = codecOf(table);
  return fromRow ? fromRow(row) : rowToApp(row);
}

export const decodeRows = (table, rows) => (rows ?? []).map((row) => decodeRow(table, row));

export function encodeRow(table, obj) {
  const { toRow } = codecOf(table);
  return toRow ? toRow(obj) : appToRow(obj);
}

// Untuk insert: tabel dengan pk teks tanpa default butuh id dari klien.
export function withNewId(table, obj) {
  const { pk } = codecOf(table);
  if (pk !== "id" || obj.id !== undefined) return obj;
  return { ...obj, id: crypto.randomUUID() };
}
