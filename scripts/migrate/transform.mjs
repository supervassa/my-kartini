// Ubah dokumen hasil ekspor Firestore (scripts/migrate/out/*.json) menjadi baris Postgres
// sesuai skema di supabase/migrations/. Murni (tanpa jaringan) supaya bisa diuji.
//
// Aturan umum:
// - id dokumen dipertahankan. users.id = UID Firebase (auth_id diisi saat akun Auth dibuat).
// - camelCase -> snake_case untuk kolom.
// - string kosong pada kolom unik/opsional -> null.
// - status WB (string) -> status_wb; status staf/pengajar/calon (boolean) -> status_aktif.
// - lokasi {lat,lng} -> lokasi_lat, lokasi_lng.
// - audit: timestamp -> occurred_at; performedBy tetap teks (tanpa FK).
// - Entri yang tidak valid TIDAK dibuang diam-diam: dicatat di `issues`.

import { createHash } from "node:crypto";

// ID Firestore (20 karakter acak) bukan uuid. Untuk kolom bertipe uuid, dibuat uuid
// yang deterministik dari hash ID itu, sehingga impor yang diulang tetap menghasilkan ID yang sama.
export const uuidFromId = (id) => {
  const h = createHash("md5").update(String(id)).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
};

const ROLE_KD = { superadmin: 99, admin: 11, pengajar: 33, wb: 22, calon_wb: 21 };
const PAKET = ["Paket A", "Paket B", "Paket C"];
const ISO_RE = /^\d{4}-\d{2}-\d{2}T/;

const orNull = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" ? null : t;
  }
  return v;
};

const lower = (v) => {
  const t = orNull(v);
  return t === null ? null : String(t).toLowerCase();
};

// ISO string -> ISO string (validasi). Selain itu null.
const isoOrNull = (v) => (typeof v === "string" && ISO_RE.test(v) ? v : null);

// Tanggal "YYYY-MM-DD" dari string ISO (untuk kolom date).
const dateOrNull = (v) => {
  const t = orNull(v);
  if (t === null) return null;
  const s = String(t).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

const lokasiCols = (lokasi) => {
  if (!lokasi || typeof lokasi.lat !== "number" || typeof lokasi.lng !== "number") {
    return { lokasi_lat: null, lokasi_lng: null };
  }
  return { lokasi_lat: lokasi.lat, lokasi_lng: lokasi.lng };
};

// Hasil transformasi satu koleksi.
const ok = (rows) => ({ rows, issues: [] });

// --- users: gabungan users + admins (admins hanya dipakai bila users tidak ada) ---
export function transformUsers(userDocs, adminDocs = []) {
  const issues = [];
  const byId = new Map();

  for (const d of userDocs) {
    const role = orNull(d.role);
    if (!role || !(role in ROLE_KD)) {
      issues.push({ collection: "users", id: d.id, reason: `role tidak dikenal: ${d.role}` });
      continue;
    }
    const kd = Number(d.kd_role ?? ROLE_KD[role]);
    if (kd !== ROLE_KD[role]) {
      issues.push({ collection: "users", id: d.id, reason: `kd_role ${kd} tidak cocok dengan role ${role}` });
    }
    byId.set(d.id, d);
  }

  // Admin yang hanya ada di koleksi admins (tanpa users) ikut dimigrasi sebagai admin.
  for (const a of adminDocs) {
    const id = a.id ?? a.uid;
    if (!id || byId.has(id)) continue;
    const role = a.role === "superadmin" ? "superadmin" : "admin";
    byId.set(id, { ...a, id, role, kd_role: ROLE_KD[role] });
    issues.push({ collection: "admins", id, reason: "hanya ada di admins, dimigrasi sebagai users" });
  }

  const rows = [];
  for (const d of byId.values()) {
    const role = d.role;
    const row = {
      id: d.id,
      role,
      kd_role: ROLE_KD[role],
      nama: orNull(d.nama) ?? "Tanpa nama",
      email: lower(d.email) ?? `${d.id}@unknown.local`,
      username: lower(d.username),
      nomor_induk: orNull(d.nomorInduk),
      nik: orNull(d.nik),
      nisn: orNull(d.nisn),
      paket: PAKET.includes(d.paket) ? d.paket : null,
      tahun_angkatan: orNull(d.tahunAngkatan),
      tahun_lulus: orNull(d.tahunLulus),
      terakhir_aktif: orNull(d.terakhirAktif),
      tingkat: orNull(d.tingkat),
      nis: orNull(d.nis),
      no_hp: orNull(d.noHp),
      email_kontak: lower(d.emailKontak),
      jenis_kelamin: orNull(d.jenisKelamin),
      agama: orNull(d.agama),
      tempat_lahir: orNull(d.tempatLahir),
      tanggal_lahir: orNull(d.tanggalLahir),
      alamat: orNull(d.alamat),
      sekolah_asal: orNull(d.sekolahAsal),
      nama_ayah: orNull(d.namaAyah),
      nama_ibu: orNull(d.namaIbu),
      mapel_diampu: orNull(d.mapelDiampu),
      registration_id: orNull(d.registrationId),
      last_login: isoOrNull(d.lastLogin),
      created_at: isoOrNull(d.createdAt) ?? undefined,
      updated_at: isoOrNull(d.updatedAt) ?? undefined,
      auth_id: null,
    };

    // Status: WB = teks (AKTIF/NONAKTIF/LULUS). Data lama WB bisa boolean -> dinormalisasi.
    if (role === "wb") {
      let st = d.status;
      if (typeof st === "boolean") st = st ? "AKTIF" : "NONAKTIF";
      if (!["AKTIF", "NONAKTIF", "LULUS"].includes(st)) {
        issues.push({ collection: "users", id: d.id, reason: `status WB tidak dikenal: ${d.status}, diset AKTIF` });
        st = "AKTIF";
      }
      row.status_wb = st;
      row.status_aktif = null;
      // Kolom wajib status lain tergantung nilainya (lihat constraint di skema).
      if (st !== "LULUS") row.tahun_lulus = null;
      if (st !== "NONAKTIF") row.terakhir_aktif = null;
      if (st === "LULUS" && !row.tahun_lulus) {
        issues.push({ collection: "users", id: d.id, reason: "status LULUS tanpa tahun_lulus" });
      }
      if (st === "NONAKTIF" && !row.terakhir_aktif) {
        issues.push({ collection: "users", id: d.id, reason: "status NONAKTIF tanpa terakhir_aktif" });
      }
    } else {
      row.status_aktif = typeof d.status === "boolean" ? d.status : d.status !== "NONAKTIF";
      row.status_wb = null;
    }

    // calon_wb wajib registration_id (constraint users_calon_registration).
    if (role === "calon_wb" && !row.registration_id) row.registration_id = d.id;

    // Kolom wb wajib nomor_induk? Tidak di DB, tapi login WB bergantung padanya.
    if (role === "wb" && !row.nomor_induk) {
      issues.push({ collection: "users", id: d.id, reason: "WB tanpa nomorInduk (tidak bisa login dengan Nomor Induk)" });
    }

    rows.push(row);
  }

  // NIK harus unik (sama dengan indeks wbNik lama). Tandai duplikat.
  const seenNik = new Map();
  for (const r of rows) {
    if (!r.nik) continue;
    if (seenNik.has(r.nik)) {
      issues.push({ collection: "users", id: r.id, reason: `NIK ganda dengan ${seenNik.get(r.nik)}` });
      r.nik = null;
    } else {
      seenNik.set(r.nik, r.id);
    }
  }
  const seenNi = new Map();
  for (const r of rows) {
    if (!r.nomor_induk) continue;
    if (seenNi.has(r.nomor_induk)) {
      issues.push({ collection: "users", id: r.id, reason: `Nomor Induk ganda dengan ${seenNi.get(r.nomor_induk)}` });
      r.nomor_induk = null;
    } else {
      seenNi.set(r.nomor_induk, r.id);
    }
  }
  const seenUser = new Map();
  for (const r of rows) {
    if (!r.username) continue;
    if (seenUser.has(r.username)) {
      issues.push({ collection: "users", id: r.id, reason: `username ganda dengan ${seenUser.get(r.username)}` });
      r.username = null;
    } else {
      seenUser.set(r.username, r.id);
    }
  }

  // Hapus kunci undefined agar tidak ikut dikirim (biar default DB berlaku).
  for (const r of rows) for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k];
  return { rows, issues };
}

// --- subjects / schedules / tugas / news / invoices / notifications / registrations ---
// Baris mapel ganda yang dibuang saat impor. Keputusan pemilik data:
// "BAHASA INDONESIA" Paket C dua kali, dipertahankan C02 (id 7CzxUvINwqniwUvQH1OI).
const MAPEL_DIBUANG = new Set(["X9JZRAGhasjsWG52fFAU"]);

export function transformSubjects(docs) {
  return ok(docs.filter((d) => !MAPEL_DIBUANG.has(d.id)).map((d) => ({
    id: d.id,
    nama: d.nama,
    paket: d.paket,
    kode: orNull(d.kode),
    created_at: isoOrNull(d.createdAt) ?? undefined,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

export function transformSchedules(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    nama_mapel: d.namaMapel,
    hari: d.hari,
    jam_mulai: d.jamMulai,
    jam_selesai: d.jamSelesai,
    pengajar: d.pengajar,
    paket: d.paket,
    created_at: isoOrNull(d.createdAt) ?? undefined,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

export function transformTugas(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    mapel_id: d.mapelId,
    mapel_nama: d.mapelNama,
    paket: d.paket,
    judul: d.judul,
    link_file: d.linkFile,
    author: d.author ?? "",
    created_at: isoOrNull(d.createdAt) ?? undefined,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

export function transformNews(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    title: d.title,
    deskripsi: d.deskripsi,
    tipe_media: d.tipeMedia,
    media_type: orNull(d.mediaType),
    media_url: orNull(d.mediaUrl),
    media_base64: orNull(d.mediaBase64),
    author: d.author ?? "",
    created_at: isoOrNull(d.createdAt) ?? undefined,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

export function transformInvoices(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    wb_id: d.wbId,
    nama: d.nama,
    keterangan: d.keterangan,
    jumlah: d.jumlah,
    jatuh_tempo: dateOrNull(d.jatuhTempo),
    status: d.status,
    created_at: isoOrNull(d.createdAt) ?? undefined,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

export function transformNotifications(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    category: d.category,
    title: d.title,
    body: d.body,
    link: orNull(d.link),
    audiences: d.audiences,
    created_at: isoOrNull(d.createdAt) ?? undefined,
    created_by: d.createdBy,
    created_by_name: d.createdByName ?? "",
    created_by_role: d.createdByRole,
  })));
}

export function transformNotificationReads(docs) {
  return ok(docs.map((d) => ({
    user_id: d.id,
    last_seen_at: isoOrNull(d.lastSeenAt) ?? new Date(0).toISOString(),
  })));
}

export function transformWbPhotos(docs) {
  return ok(docs.map((d) => ({
    user_id: d.id,
    base64: d.base64,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

export function transformAuditLogs(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    action: d.action,
    module: d.module,
    target_id: d.targetId,
    target_type: d.targetType,
    performed_by: d.performedBy,
    performed_by_name: d.performedByName ?? "",
    performed_by_email: d.performedByEmail ?? "",
    occurred_at: isoOrNull(d.timestamp) ?? new Date(0).toISOString(),
    metadata: d.metadata ?? {},
  })));
}

// Riwayat antrean email tidak dikirim ulang: status pasti tidak diketahui dari data lama,
// dan pengiriman ulang bisa menyerbu pengguna dengan email lama. Ditandai failed.
export function transformMail(docs) {
  return ok(docs.map((d) => ({
    id: uuidFromId(d.id),
    to_email: d.to,
    subject: d.message?.subject ?? "",
    html: d.message?.html ?? "",
    status: "failed",
    last_error: "dimigrasi dari Firestore, tidak dikirim ulang",
  })));
}

// --- Tabel dengan lokasi / sesi ---
export function transformClassSessions(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    schedule_id: d.scheduleId,
    nama_mapel: d.namaMapel,
    paket: d.paket,
    hari: d.hari,
    tanggal: dateOrNull(d.tanggal),
    durasi_menit: d.durasiMenit,
    pengajar_id: d.pengajarId,
    pengajar_nama: d.pengajarNama,
    ...lokasiCols(d.lokasi),
    foto_base64: d.fotoBase64,
    started_at: isoOrNull(d.startedAt),
    stopped_at: isoOrNull(d.stoppedAt),
    finalized_at: isoOrNull(d.finalizedAt),
  })));
}

export function transformPresensi(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    wb_id: d.wbId,
    nama: d.nama,
    status: d.status,
    tanggal: dateOrNull(d.tanggal),
    recorded_by: d.recordedBy,
    session_id: orNull(d.sessionId),
    nama_mapel: orNull(d.namaMapel),
    ...lokasiCols(d.lokasi),
    foto_base64: orNull(d.fotoBase64),
    mode: orNull(d.mode),
    created_at: isoOrNull(d.createdAt) ?? undefined,
  })));
}

export function transformRegistrations(docs) {
  return ok(docs.map((d) => ({
    id: d.id,
    status: d.status,
    nama_lengkap: d.namaLengkap,
    email: lower(d.email),
    no_hp: d.noHp,
    nik: d.nik,
    nisn: d.nisn ?? "",
    tempat_lahir: d.tempatLahir,
    tanggal_lahir: dateOrNull(d.tanggalLahir),
    jenis_kelamin: d.jenisKelamin,
    alamat: d.alamat,
    deadline_at: isoOrNull(d.deadlineAt) ?? new Date(0).toISOString(),
    payment_proof: d.paymentProof ?? null,
    payment_verified_by: orNull(d.paymentVerifiedBy),
    payment_verified_at: isoOrNull(d.paymentVerifiedAt),
    rejection_reason: orNull(d.rejectionReason),
    nama_wali: orNull(d.namaWali),
    no_hp_wali: orNull(d.noHpWali),
    program: PAKET.includes(d.program) ? d.program : null,
    dokumen: d.dokumen ?? null,
    profile_completed_at: isoOrNull(d.profileCompletedAt),
    activated_by: orNull(d.activatedBy),
    activated_at: isoOrNull(d.activatedAt),
    created_at: isoOrNull(d.createdAt) ?? undefined,
    updated_at: isoOrNull(d.updatedAt) ?? undefined,
  })));
}

// Hanya memastikan ada di users (sumber kebenaran) dan mencatat duplikasi.
export function auditWbNik(wbNikDocs, userRows) {
  const issues = [];
  const byNik = new Map(userRows.filter((u) => u.nik).map((u) => [u.nik, u.id]));
  for (const d of wbNikDocs) {
    const owner = byNik.get(d.id);
    if (!owner) issues.push({ collection: "wbNik", id: d.id, reason: "NIK tidak ada di users (indeks yatim)" });
    else if (d.uid && d.uid !== owner) issues.push({ collection: "wbNik", id: d.id, reason: `uid indeks ${d.uid} != users ${owner}` });
  }
  return issues;
}

// Urutan impor: tabel induk sebelum tabel anak (FK).
export const IMPORT_ORDER = [
  "users",
  "subjects",
  "schedules",
  "tugas",
  "class_sessions",
  "presensi",
  "invoices",
  "registrations",
  "news",
  "notifications",
  "notification_reads",
  "audit_logs",
  "wb_photos",
  "mail_outbox",
];
