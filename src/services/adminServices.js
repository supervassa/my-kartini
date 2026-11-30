import {
  deleteRow,
  getRow,
  insertRow,
  listRows,
  nowIso,
  updateRow,
  upsertRow,
} from "../lib/db/index.js";
import { invokeEdge } from "../lib/edge.js";
import {
  buildPengajarLoginEmail,
  isValidNIK,
  isValidUsernamePengajar,
  normalizeUsernamePengajar,
} from "../utils/wbLogin.js";
import {
  notifyBeritaBaru,
  notifyTagihan,
  notifyTugasBaru,
} from "./notificationServices.js";

const CURRENT_TAHUN_AJARAN = (() => {
  const y = new Date().getFullYear();
  return `${y}/${y + 1}`;
})();

// Pilih hanya kolom yang ada di tabel. Data form tidak boleh membawa kolom asing ke database.
const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

// Antrean email (tabel mail_outbox). Pengirim email dikerjakan worker terpisah yang belum dibuat,
// jadi baris ini menunggu di antrean (dormant), bukan error.
export const queueEmail = async ({ to, subject, html }) => {
  try {
    await insertRow("mail_outbox", { to, message: { subject, html } });
  } catch (err) {
    console.warn("Antrean email belum dapat ditulis:", err);
  }
};

// Helper Audit Log
export const createAuditLog = async (
  actor,
  action,
  moduleName,
  targetId,
  metadata = {},
) => {
  try {
    await insertRow("audit_logs", {
      action,
      module: moduleName,
      targetId,
      targetType: moduleName.toLowerCase(),
      performedBy: actor?.uid || "system",
      performedByName: actor?.nama || actor?.displayName || "Admin",
      performedByEmail: actor?.email || "",
      timestamp: nowIso(),
      metadata,
    });
  } catch (err) {
    console.warn("Gagal merekam audit log:", err);
  }
};

// Update field data (bukan email/status) pada baris users.
const updateUserRecord = async (userId, data, actor, moduleName) => {
  await updateRow("users", userId, data);
  await createAuditLog(actor, "UPDATE", moduleName, userId, {
    nama: data.nama,
  });
};

// Toggle status aktif/nonaktif pada staf dan pengajar (kolom status_aktif).
const toggleUserStatus = async (user, actor, moduleName) => {
  const nextStatus = !(user.status !== false);
  await updateRow("users", user.id, { status: nextStatus });
  await createAuditLog(
    actor,
    nextStatus ? "ACTIVATE" : "DEACTIVATE",
    moduleName,
    user.id,
    { nama: user.nama },
  );
  return nextStatus;
};

// Password tersimpan (terenkripsi) untuk WB atau pengajar. Null bila belum ada (akun lama).
const revealSecret = async (userId) => {
  try {
    const res = await invokeEdge("wb-secret", { action: "reveal", userId });
    return res?.password ?? null;
  } catch (err) {
    if (err.code === "secret-not-found") return null;
    throw err;
  }
};

// --- 1. MANAJEMEN WARGA BELAJAR (WB) ---
// WB login pakai Nomor Induk (angka) + password yang di-generate & dicetak admin, BUKAN email.
// Nomor Induk dipetakan ke synthetic email di sisi server (admin-users).

// Field opsional WB yang, bila diisi, ikut disimpan di profil (harus sinkron dengan
// kolom di tabel users dan WB_PROFILE_COLUMNS di supabase/functions/admin-users).
export const WB_OPTIONAL_FIELDS = [
  "noHp",
  "emailKontak",
  "jenisKelamin",
  "agama",
  "tempatLahir",
  "tanggalLahir",
  "alamat",
  "sekolahAsal",
  "namaAyah",
  "namaIbu",
  "tingkat",
  "nis",
];

// Field yang boleh diubah SENDIRI oleh WB di halaman Profil. Sisanya (NISN, NIK,
// paket, tahunAngkatan, tingkat, status, nomorInduk, email) hanya via admin —
// ditegakkan oleh guard users_guard di database.
export const WB_SELF_EDITABLE_FIELDS = [
  "nama",
  "emailKontak",
  "noHp",
  "jenisKelamin",
  "agama",
  "tempatLahir",
  "tanggalLahir",
  "alamat",
  "sekolahAsal",
  "namaAyah",
  "namaIbu",
];

// Susun objek field data diri WB dari input mentah (form / impor). Kosong = tidak
// dikirim, kecuali NISN yang selalu ditulis ("NISN belum ada" bila kosong).
export const buildWbProfileFields = (dataWB) => {
  const out = {};
  for (const key of WB_OPTIONAL_FIELDS) {
    const val = dataWB[key];
    if (val != null && String(val).trim()) {
      out[key] =
        key === "emailKontak"
          ? String(val).trim().toLowerCase()
          : String(val).trim();
    }
  }
  const nisn = String(dataWB.nisn || "").trim();
  out.nisn = nisn || "NISN belum ada";
  return out;
};

// Pembuatan akun dilakukan Edge Function admin-users (service role). Di sana juga
// password di-generate, dienkripsi, dan dicatat ke audit. Error NIK/Nomor Induk ganda
// datang dengan err.code "nik-taken" atau "nomor-induk-taken".
export const createWB = async (dataWB, actor) => {
  const { nama, nomorInduk, paket, tahunAngkatan, nik } = dataWB;
  const nikClean = String(nik || "").trim();
  if (!isValidNIK(nikClean)) {
    throw new Error("NIK wajib diisi dan harus 16 digit angka.");
  }
  const res = await invokeEdge("admin-users", {
    action: "createWb",
    nama,
    nik: nikClean,
    nomorInduk: String(nomorInduk).trim(),
    paket,
    tahunAngkatan,
    ...buildWbProfileFields(dataWB),
  });
  void actor; // pencatatan audit ada di server, memakai identitas pemanggil
  return { uid: res.uid, nomorInduk: res.nomorInduk, password: res.password };
};

// Baca password WB tersimpan — untuk dibacakan ke WB yang lupa. Hanya staf (Edge Function).
export const getWBPassword = (wb) => revealSecret(wb.id);

// Reset password WB dari sisi admin: password baru dibuat server, diganti di Auth,
// lalu disimpan terenkripsi. Tidak perlu password lama.
export const resetWBPassword = async (wb, actor) => {
  if (!wb.nomorInduk) {
    throw new Error(
      "WB ini dibuat sebelum fitur Nomor Induk. Gunakan 'Kirim Email Reset Password'.",
    );
  }
  void actor;
  const res = await invokeEdge("wb-secret", { action: "reset", userId: wb.id });
  return res.password;
};

// Migrasi data lama: sebelum status WB jadi 3-state, field ini boolean (true/false).
export const normalizeWBStatus = (status) => {
  if (status === "AKTIF" || status === "NONAKTIF" || status === "LULUS")
    return status;
  return status === false ? "NONAKTIF" : "AKTIF";
};

// Kolom yang boleh diedit admin lewat form WB. nomorInduk sengaja tidak ada:
// dia kredensial login (email sintetis) dan tidak boleh berubah diam-diam.
const WB_ADMIN_EDITABLE = [
  "nama",
  "paket",
  "tahunAngkatan",
  "nik",
  "nisn",
  "status",
  "tahunLulus",
  "terakhirAktif",
  ...WB_OPTIONAL_FIELDS,
];

// Edit data diri WB — status keanggotaan diubah lewat setWBLifecycleStatus, bukan di sini.
// `prevWb` = dokumen WB sebelum diedit (butuh .status). NIK ganda ditolak constraint UNIQUE.
export const updateWB = async (wbId, dataWB, actor, prevWb = {}) => {
  const hasNikField = Object.prototype.hasOwnProperty.call(dataWB, "nik");
  const newNik = hasNikField ? String(dataWB.nik || "").trim() : undefined;

  if (hasNikField && newNik && !isValidNIK(newNik)) {
    throw new Error("NIK harus 16 digit angka.");
  }

  const payload = pick(dataWB, WB_ADMIN_EDITABLE);
  payload.status = normalizeWBStatus(prevWb.status);
  if (hasNikField) payload.nik = newNik || null;

  // Rapikan field data diri opsional: kosong -> null. Email kontak dikecilkan.
  for (const key of WB_OPTIONAL_FIELDS) {
    if (key in payload && !String(payload[key] ?? "").trim()) {
      payload[key] = null;
    } else if (key === "emailKontak" && typeof payload[key] === "string") {
      payload[key] = payload[key].trim().toLowerCase();
    }
  }
  if ("nisn" in payload) {
    payload.nisn = String(payload.nisn ?? "").trim() || "NISN belum ada";
  }

  try {
    await updateUserRecord(wbId, payload, actor, "MANAJEMEN_WB");
  } catch (err) {
    if (err?.code === "23505") {
      throw new Error("NIK sudah terdaftar atas nama Warga Belajar lain.", { cause: err });
    }
    throw err;
  }
};

// Ubah status keanggotaan WB: AKTIF, NONAKTIF (catat tahun terakhir aktif), atau LULUS (catat tahun lulus).
export const setWBLifecycleStatus = async (
  { id, status, tahunLulus, terakhirAktif },
  actor,
) => {
  await updateRow("users", id, {
    status,
    tahunLulus: status === "LULUS" ? tahunLulus : null,
    terakhirAktif: status === "NONAKTIF" ? terakhirAktif : null,
  });
  await createAuditLog(actor, "UPDATE_STATUS", "MANAJEMEN_WB", id, {
    status,
    tahunLulus,
    terakhirAktif,
  });
};

// Hapus akun WB: profil dan akun login (Edge Function). Password, foto, dan
// token notifikasi ikut terhapus lewat ON DELETE CASCADE.
export const deleteWB = async (wb, actor) => {
  void actor;
  await invokeEdge("admin-users", { action: "deleteAccount", userId: wb.id });
};

// --- Foto WB (tabel wb_photos, base64) ---
export const setWBPhoto = async (wbId, base64, actor) => {
  await upsertRow("wb_photos", { id: wbId, base64 });
  await createAuditLog(actor, "UPDATE", "MANAJEMEN_WB", wbId, { event: "FOTO" });
};

export const deleteWBPhoto = async (wbId, actor) => {
  await deleteRow("wb_photos", wbId);
  await createAuditLog(actor, "UPDATE", "MANAJEMEN_WB", wbId, {
    event: "FOTO_HAPUS",
  });
};

// --- 2. MANAJEMEN PENGAJAR ---
// Pengajar login pakai username + password yang di-generate admin, sama seperti WB (bukan email).
// Username dipetakan ke synthetic email (buildPengajarLoginEmail). Email kontak disimpan terpisah.
// Akun pengajar lama yang login pakai email tidak punya username dan tetap berfungsi.
export const createPengajar = async (dataPengajar, actor) => {
  const { nama, username: rawUsername, emailKontak } = dataPengajar;
  const username = normalizeUsernamePengajar(rawUsername);
  if (!isValidUsernamePengajar(username)) {
    throw new Error(
      "Username 3–30 karakter: huruf kecil, angka, titik, strip, atau garis bawah.",
    );
  }
  const kontak = String(emailKontak || "").trim().toLowerCase();
  void actor;
  const res = await invokeEdge("admin-users", {
    action: "createStaff",
    role: "pengajar",
    nama,
    email: buildPengajarLoginEmail(username),
    username,
    emailKontak: kontak,
  });
  return { uid: res.uid, username: res.username, password: res.password };
};

// Baca password pengajar tersimpan untuk admin. Null bila belum tersimpan (akun lama).
export const getPengajarPassword = (pengajar) => revealSecret(pengajar.id);

// Reset password pengajar dari sisi admin (Edge Function wb-secret, sama dengan WB).
export const resetPengajarPassword = async (pengajar, actor) => {
  if (!pengajar.username) {
    throw new Error(
      "Pengajar ini memakai email login. Gunakan 'Kirim Email Reset Password'.",
    );
  }
  void actor;
  const res = await invokeEdge("wb-secret", { action: "reset", userId: pengajar.id });
  return res.password;
};

// Ekspor kredensial pengajar (CSV), setara dengan ekspor kredensial WB.
// Hanya pengajar yang sudah punya username (akun lama belum punya password tersimpan).
const csvCellPengajar = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const buildPengajarCredentialsCsv = async (pengajarList) => {
  const withUsername = pengajarList.filter((p) => p.username);
  const lines = ["Nama,Username,Password,Email Kontak"];
  for (const p of withUsername) {
    let pwd = "";
    try {
      pwd = (await getPengajarPassword(p)) || "";
    } catch {
      /* password tidak terbaca — biarkan kosong */
    }
    lines.push(
      [p.nama, p.username, pwd, p.emailKontak || ""].map(csvCellPengajar).join(","),
    );
  }
  return lines.join("\r\n");
};

// Kolom pengajar yang boleh diedit admin. Username dan email login tidak ikut,
// karena keduanya menentukan kredensial login.
const PENGAJAR_ADMIN_EDITABLE = ["nama", "emailKontak", "noHp", "mapelDiampu"];

export const updatePengajar = (pengajarId, dataPengajar, actor) =>
  updateUserRecord(
    pengajarId,
    pick(dataPengajar, PENGAJAR_ADMIN_EDITABLE),
    actor,
    "MANAJEMEN_PENGAJAR",
  );

export const setPengajarStatus = (pengajar, actor) =>
  toggleUserStatus(pengajar, actor, "MANAJEMEN_PENGAJAR");

export const deletePengajar = async (pengajar, actor) => {
  void actor;
  await invokeEdge("admin-users", { action: "deleteAccount", userId: pengajar.id });
};

// --- 3. MANAJEMEN MATA PELAJARAN ---
// Kode mapel dibuat otomatis: huruf paket + nomor urut 2 digit per paket (A01, B01, C01...).
const PAKET_KODE_PREFIX = { "Paket A": "A", "Paket B": "B", "Paket C": "C" };

const generateKodeMapel = async (paket) => {
  const prefix = PAKET_KODE_PREFIX[paket] || "X";
  const rows = await listRows("subjects", (q) => q.eq("paket", paket));
  let maxUrut = 0;
  for (const row of rows) {
    const match = String(row.kode || "").match(/^[A-Z](\d+)$/);
    if (match) maxUrut = Math.max(maxUrut, parseInt(match[1], 10));
  }
  return `${prefix}${String(maxUrut + 1).padStart(2, "0")}`;
};

export const createMapel = async (dataMapel, actor) => {
  const kode = await generateKodeMapel(dataMapel.paket);
  const created = await insertRow("subjects", {
    nama: dataMapel.nama,
    paket: dataMapel.paket,
    kode,
  });
  await createAuditLog(actor, "CREATE", "MATA_PELAJARAN", created.id, {
    namaMapel: dataMapel.nama,
    kode,
  });
  return created.id;
};

export const updateMapel = async (mapelId, dataMapel, actor) => {
  const prev = (await getRow("subjects", mapelId)) || {};
  const payload = { nama: dataMapel.nama, paket: dataMapel.paket };
  // Buatkan kode bila: mapel lama belum punya, atau paket dipindah ke paket lain
  // sehingga prefix kode tidak lagi cocok.
  const prefix = PAKET_KODE_PREFIX[dataMapel.paket] || "X";
  if (!prev.kode || !String(prev.kode).startsWith(prefix)) {
    payload.kode = await generateKodeMapel(dataMapel.paket);
  }
  await updateRow("subjects", mapelId, payload);
  await createAuditLog(actor, "UPDATE", "MATA_PELAJARAN", mapelId, {
    namaMapel: dataMapel.nama,
    kode: payload.kode || prev.kode || "",
  });
};

export const deleteMapel = async (mapelId, actor) => {
  await deleteRow("subjects", mapelId);
  await createAuditLog(actor, "DELETE", "MATA_PELAJARAN", mapelId);
};

// --- 4. MANAJEMEN BERITA / KONTEN ---

// Kolom media berita sesuai tipe: video / gambar-upload / gambar-url. Kolom yang tidak
// dipakai null (sesuai constraint news_media_shape).
const beritaMediaPayload = ({ tipeMedia, mediaType, mediaUrl, mediaBase64 }) => {
  if (tipeMedia === "video") {
    return { mediaType: null, mediaUrl, mediaBase64: null };
  }
  if (mediaType === "upload") {
    return { mediaType, mediaUrl: null, mediaBase64 };
  }
  return { mediaType: "url", mediaUrl, mediaBase64: null };
};

export const createBerita = async (dataBerita, actor) => {
  const { title, deskripsi, tipeMedia } = dataBerita;
  const created = await insertRow("news", {
    title,
    deskripsi,
    tipeMedia,
    ...beritaMediaPayload(dataBerita),
    author: actor?.nama || actor?.displayName || "Admin",
  });
  await createAuditLog(actor, "CREATE", "BERITA", created.id, { title });
  // Berita baru -> notifikasi ke WB & Pengajar. Gagalnya tidak membatalkan pembuatan berita.
  notifyBeritaBaru(created.id, title, actor).catch((err) =>
    console.warn("Notifikasi berita gagal dikirim:", err),
  );
  return created.id;
};

export const updateBerita = async (beritaId, dataBerita, actor) => {
  const { title, deskripsi, tipeMedia } = dataBerita;
  await updateRow("news", beritaId, {
    title,
    deskripsi,
    tipeMedia,
    ...beritaMediaPayload(dataBerita),
  });
  await createAuditLog(actor, "UPDATE", "BERITA", beritaId, { title });
};

export const deleteBerita = async (beritaId, actor) => {
  await deleteRow("news", beritaId);
  await createAuditLog(actor, "DELETE", "BERITA", beritaId);
};

// --- 5. PENDAFTAR CALON WB: verifikasi bayar → lengkapi profil → aktivasi ---

// Admin meng-ACC bukti pembayaran → countdown berhenti, calon lanjut lengkapi profil.
export const verifyRegistrationPayment = async (regId, actor) => {
  if (!actor?.uid) throw new Error("Sesi admin tidak valid.");
  await updateRow("registrations", regId, {
    status: "LUNAS",
    paymentVerifiedBy: actor.uid,
    paymentVerifiedAt: nowIso(),
  });
  await createAuditLog(actor, "UPDATE_STATUS", "PENDAFTARAN", regId, {
    status: "LUNAS",
  });
};

// Admin menolak bukti bayar → status balik ke MENUNGGU_PEMBAYARAN, countdown lanjut.
export const rejectRegistrationPayment = async (regId, reason, actor) => {
  await updateRow("registrations", regId, {
    status: "MENUNGGU_PEMBAYARAN",
    paymentProof: null,
    rejectionReason: (reason || "Bukti pembayaran tidak valid.").slice(0, 300),
  });
  await createAuditLog(actor, "UPDATE_STATUS", "PENDAFTARAN", regId, {
    status: "TOLAK_BAYAR",
  });
};

// Admin menolak pendaftaran sepenuhnya.
export const rejectRegistration = async (regId, reason, actor) => {
  await updateRow("registrations", regId, {
    status: "DITOLAK",
    rejectionReason: (reason || "Pendaftaran ditolak.").slice(0, 300),
  });
  await createAuditLog(actor, "UPDATE_STATUS", "PENDAFTARAN", regId, {
    status: "DITOLAK",
  });
};

// Aktivasi: users calon_wb -> wb (id dan login tetap sama), registrations ditutup.
export const activateCalonWB = async (registration, actor) => {
  if (!actor?.uid) throw new Error("Sesi admin tidak valid.");
  const uid = registration.id;

  try {
    await updateRow("users", uid, {
      nama: registration.namaLengkap,
      email: registration.email,
      role: "wb",
      kd_role: 22,
      status: "AKTIF",
      statusAktif: null,
      paket: registration.program,
      tahunAngkatan: CURRENT_TAHUN_AJARAN,
      nik: registration.nik || null,
      noHp: registration.noHp || null,
      registrationId: null,
    });
  } catch (err) {
    if (err?.code === "23505") {
      throw new Error("NIK sudah terdaftar atas nama Warga Belajar lain.", { cause: err });
    }
    throw err;
  }

  await updateRow("registrations", uid, {
    status: "DIAKTIFKAN",
    activatedBy: actor.uid,
    activatedAt: nowIso(),
  });

  await createAuditLog(actor, "ACTIVATE", "MANAJEMEN_WB", uid, {
    nama: registration.namaLengkap,
  });
  await queueEmail({
    to: registration.email,
    subject: "Akun Warga Belajar PKBM KARTINI telah aktif",
    html:
      `<p>Halo ${registration.namaLengkap},</p>` +
      `<p>Akun Warga Belajar Anda di PKBM KARTINI sudah diaktifkan. Silakan login memakai email ` +
      `<b>${registration.email}</b> dan password yang telah Anda buat. Jika lupa password, gunakan menu ` +
      `"Lupa password?" di halaman login.</p>`,
  });
};

// Admin/Superadmin kirim tautan reset password untuk WB / Pengajar. Dikirim server
// (Edge Function admin-users), yang juga mencatat audit.
export const resetUserPassword = async (user, actor, moduleName) => {
  void actor;
  void moduleName;
  await invokeEdge("admin-users", { action: "sendResetEmail", userId: user.id });
};

// --- 6. MANAJEMEN JADWAL ---
const JADWAL_FIELDS = ["namaMapel", "hari", "jamMulai", "jamSelesai", "pengajar", "paket"];

export const createJadwal = async (dataJadwal, actor) => {
  const created = await insertRow("schedules", pick(dataJadwal, JADWAL_FIELDS));
  await createAuditLog(actor, "CREATE", "JADWAL", created.id, {
    hari: dataJadwal.hari,
    mapel: dataJadwal.namaMapel,
  });
  return created.id;
};

export const updateJadwal = async (jadwalId, dataJadwal, actor) => {
  await updateRow("schedules", jadwalId, pick(dataJadwal, JADWAL_FIELDS));
  await createAuditLog(actor, "UPDATE", "JADWAL", jadwalId, {
    hari: dataJadwal.hari,
    mapel: dataJadwal.namaMapel,
  });
};

export const deleteJadwal = async (jadwalId, actor) => {
  await deleteRow("schedules", jadwalId);
  await createAuditLog(actor, "DELETE", "JADWAL", jadwalId);
};

// --- 7. REKAP KEHADIRAN ---
const PRESENSI_ADMIN_FIELDS = ["wbId", "nama", "status", "tanggal", "sessionId", "namaMapel"];

export const recordPresensi = async (dataPresensi, actor) => {
  if (!actor?.uid) throw new Error("Sesi admin tidak valid.");
  const created = await insertRow("presensi", {
    ...pick(dataPresensi, PRESENSI_ADMIN_FIELDS),
    recordedBy: actor.uid,
  });
  await createAuditLog(actor, "CREATE", "PRESENSI", created.id, {
    nama: dataPresensi.nama,
    status: dataPresensi.status,
  });
  return created.id;
};

export const deletePresensi = async (presensiId, actor, meta = {}) => {
  await deleteRow("presensi", presensiId);
  await createAuditLog(actor, "DELETE", "PRESENSI", presensiId, meta);
};

export const deleteSesiKelas = async (sessionId, actor, meta = {}) => {
  try {
    await deleteRow("class_sessions", sessionId);
  } catch (err) {
    if (err?.code === "23503") {
      throw new Error("Sesi ini masih punya data kehadiran. Hapus data kehadirannya dulu.", {
        cause: err,
      });
    }
    throw err;
  }
  await createAuditLog(actor, "DELETE", "CLASS_SESSION", sessionId, meta);
};

// --- 8. INFORMASI TAGIHAN ---
export const createTagihan = async (dataTagihan, actor) => {
  const created = await insertRow("invoices", {
    wbId: dataTagihan.wbId,
    nama: dataTagihan.nama,
    keterangan: dataTagihan.keterangan,
    jumlah: dataTagihan.jumlah,
    jatuhTempo: dataTagihan.jatuhTempo,
    status: dataTagihan.status || "BELUM_LUNAS",
  });
  await createAuditLog(actor, "CREATE", "TAGIHAN", created.id, {
    nama: dataTagihan.nama,
    jumlah: dataTagihan.jumlah,
  });
  // Notifikasi tagihan baru ke WB terkait (tanpa nominal — body generik demi privasi).
  notifyTagihan({ wbId: dataTagihan.wbId }, actor).catch((err) =>
    console.warn("Notifikasi tagihan gagal dikirim:", err),
  );
  return created.id;
};

// `invoice` (opsional) = dokumen tagihan yang sedang diubah — dipakai untuk mengirim
// notifikasi ke WB pemiliknya saat status berubah (mis. ditandai LUNAS).
export const updateTagihanStatus = async (tagihanId, status, actor, invoice) => {
  await updateRow("invoices", tagihanId, { status });
  await createAuditLog(actor, "UPDATE_STATUS", "TAGIHAN", tagihanId, {
    status,
  });
  if (invoice?.wbId) {
    notifyTagihan({ wbId: invoice.wbId, status }, actor).catch((err) =>
      console.warn("Notifikasi tagihan gagal dikirim:", err),
    );
  }
};

// Edit detail tagihan (WB, keterangan, nominal, jatuh tempo) tanpa mengubah status.
export const updateTagihan = async (tagihanId, dataTagihan, actor) => {
  await updateRow("invoices", tagihanId, {
    wbId: dataTagihan.wbId,
    nama: dataTagihan.nama,
    keterangan: dataTagihan.keterangan,
    jumlah: dataTagihan.jumlah,
    jatuhTempo: dataTagihan.jatuhTempo,
  });
  await createAuditLog(actor, "UPDATE", "TAGIHAN", tagihanId, {
    nama: dataTagihan.nama,
    jumlah: dataTagihan.jumlah,
  });
};

// Hapus tagihan permanen. Dipakai untuk koreksi salah input (mis. WB / nominal keliru).
export const deleteTagihan = async (tagihanId, actor, invoice) => {
  await deleteRow("invoices", tagihanId);
  await createAuditLog(actor, "DELETE", "TAGIHAN", tagihanId, {
    nama: invoice?.nama,
    jumlah: invoice?.jumlah,
  });
};

// --- 9. MANAJEMEN TUGAS ---
// Tugas menempel pada satu mapel; input inti judul + link file Google Drive.
// mapelNama & paket didenormalisasi dari subjects saat pemanggil menyusun payload.
export const createTugas = async (dataTugas, actor) => {
  const created = await insertRow("tugas", {
    mapelId: dataTugas.mapelId,
    mapelNama: dataTugas.mapelNama,
    paket: dataTugas.paket,
    judul: dataTugas.judul.trim(),
    linkFile: dataTugas.linkFile.trim(),
    author: actor?.nama || actor?.displayName || "Admin",
  });
  await createAuditLog(actor, "CREATE", "TUGAS", created.id, {
    judul: dataTugas.judul,
    mapel: dataTugas.mapelNama,
  });
  // Tugas baru -> notifikasi ke WB paket terkait & Pengajar.
  notifyTugasBaru(
    {
      judul: dataTugas.judul.trim(),
      mapelNama: dataTugas.mapelNama,
      paket: dataTugas.paket,
    },
    actor,
  ).catch((err) => console.warn("Notifikasi tugas gagal dikirim:", err));
  return created.id;
};

export const updateTugas = async (tugasId, dataTugas, actor) => {
  await updateRow("tugas", tugasId, {
    mapelId: dataTugas.mapelId,
    mapelNama: dataTugas.mapelNama,
    paket: dataTugas.paket,
    judul: dataTugas.judul.trim(),
    linkFile: dataTugas.linkFile.trim(),
  });
  await createAuditLog(actor, "UPDATE", "TUGAS", tugasId, {
    judul: dataTugas.judul,
    mapel: dataTugas.mapelNama,
  });
};

export const deleteTugas = async (tugasId, actor) => {
  await deleteRow("tugas", tugasId);
  await createAuditLog(actor, "DELETE", "TUGAS", tugasId);
};
