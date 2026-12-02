import { getRow, nowIso, updateRow, upsertRow } from "../lib/db/index.js";
import { invokeEdge } from "../lib/edge.js";
import { isPeriodeValid } from "../../supabase/functions/_shared/periodePendaftaran.js";
import { createAuditLog } from "./adminServices.js";

// Batas waktu pembayaran pendaftaran sejak formulir dikirim (dihitung di server).
export const REGISTRATION_DEADLINE_HOURS = 48;

// Batas panjang string base64 untuk media (sama dengan CHECK di tabel).
const MAX_BASE64_LEN = 900000;

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("File gagal dibaca."));
    reader.readAsDataURL(file);
  });

// Ubah file jadi {base64, fileName, fileType}; tolak file yang terlalu besar.
export const readFileField = async (file) => {
  if (!file) return null;
  const base64 = await fileToBase64(file);
  if (typeof base64 !== "string" || base64.length === 0) {
    throw new Error(`File "${file.name}" tidak valid.`);
  }
  if (base64.length > MAX_BASE64_LEN) {
    throw new Error(
      `Ukuran file "${file.name}" terlalu besar (maks ± 650 KB). Kompres dulu lalu coba lagi.`,
    );
  }
  return {
    base64,
    fileName: file.name || "file",
    fileType: file.type || "application/octet-stream",
  };
};

// --- COUNTDOWN HELPERS ---
export const toMillis = (ts) => {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
};

export const remainingMs = (deadlineAt) =>
  Math.max(0, toMillis(deadlineAt) - Date.now());

export const formatCountdown = (ms) => {
  const total = Math.floor(ms / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
};

// Pendaftaran dianggap kedaluwarsa hanya jika belum mengunggah bukti bayar.
export const isRegistrationExpired = (reg) => {
  if (!reg) return true;
  if (reg.status === "KEDALUWARSA") return true;
  return (
    reg.status === "MENUNGGU_PEMBAYARAN" && remainingMs(reg.deadlineAt) <= 0
  );
};

// --- 1. SUBMIT FORMULIR PENDAFTARAN (guest) ---
// Edge Function register-calon membuat akun, profil, dan pendaftaran sekaligus,
// lalu mengirim tautan set password. Error datang dengan err.code, mis. "email-taken".
export const submitRegistration = async (form) => {
  const res = await invokeEdge("register-calon", {
    namaLengkap: form.namaLengkap.trim(),
    email: form.email.trim().toLowerCase(),
    noHp: form.noHp.trim(),
    nik: form.nik.trim(),
    nisn: (form.nisn || "").trim(),
    tempatLahir: form.tempatLahir.trim(),
    tanggalLahir: form.tanggalLahir,
    jenisKelamin: form.jenisKelamin,
    alamat: form.alamat.trim(),
  });
  return { uid: res.uid, email: res.email };
};

// --- 2. UNGGAH BUKTI PEMBAYARAN (calon WB) ---
export const uploadPaymentProof = async (uid, file) => {
  const proof = await readFileField(file);
  await updateRow("registrations", uid, {
    paymentProof: { ...proof, uploadedAt: nowIso() },
    rejectionReason: null,
    status: "MENUNGGU_VERIFIKASI",
  });
};

// --- 3. LENGKAPI PROFIL (calon WB, setelah pembayaran diverifikasi) ---
export const completeCalonProfile = async (uid, data) => {
  // File baru menang; jika tidak dipilih, pakai dokumen yang sudah tersimpan.
  const pasFoto =
    (await readFileField(data.pasFoto)) ||
    data.existingDokumen?.pasFoto ||
    null;
  const dokumenPendukung =
    (await readFileField(data.dokumenPendukung)) ||
    data.existingDokumen?.dokumenPendukung ||
    null;
  if (!pasFoto || !dokumenPendukung) {
    throw new Error("Pas foto dan dokumen pendukung wajib diunggah.");
  }
  const dokumen = { pasFoto, dokumenPendukung };

  await updateRow("registrations", uid, {
    namaLengkap: data.namaLengkap.trim(),
    noHp: data.noHp.trim(),
    nik: data.nik.trim(),
    nisn: (data.nisn || "").trim(),
    tempatLahir: data.tempatLahir.trim(),
    tanggalLahir: data.tanggalLahir,
    jenisKelamin: data.jenisKelamin,
    alamat: data.alamat.trim(),
    namaWali: data.namaWali.trim(),
    noHpWali: data.noHpWali.trim(),
    program: data.program,
    dokumen,
    profileCompletedAt: nowIso(),
  });
};

// --- 4. TANDAI KEDALUWARSA (best-effort dari client saat countdown habis) ---
export const markRegistrationExpired = async (uid) => {
  try {
    await updateRow("registrations", uid, { status: "KEDALUWARSA" });
  } catch {
    // Database menegakkan syarat; kegagalan di sini tidak fatal untuk UI.
  }
};

// --- 5. JADWAL PENDAFTARAN ---
// Satu baris (id = 1). Null = admin belum mengatur periode. Dibaca publik; diubah hanya staf.
export const getPeriodePendaftaran = () => getRow("registration_periods", 1);

// Admin/superadmin mengatur tanggal buka dan tutup ("YYYY-MM-DD", WIB, inklusif).
export const saveRegistrationPeriod = async ({ opensOn, closesOn }, actor) => {
  if (!actor?.uid) throw new Error("Sesi admin tidak valid.");
  if (!isPeriodeValid(opensOn, closesOn)) {
    throw new Error("Tanggal tutup tidak boleh sebelum tanggal buka.");
  }
  await upsertRow("registration_periods", {
    id: 1,
    opensOn,
    closesOn,
    updatedBy: actor.uid,
  });
  // Aksi audit terbatas (CREATE/UPDATE/...), jadi pakai UPDATE; targetId = id periode.
  await createAuditLog(actor, "UPDATE", "PENDAFTARAN", "1", {
    opensOn,
    closesOn,
  });
};

// --- 6. BERSIHKAN PENDAFTAR KEDALUWARSA (admin/superadmin) ---
// Edge Function menghapus calon yang batas bayarnya lewat, beserta akun login-nya.
// Balasan: { deleted, gagal, sisa } (sisa = true bila masih ada yang perlu dibersihkan).
export const bersihkanPendaftarKedaluwarsa = () =>
  invokeEdge("bersihkan-pendaftar", {});

// --- 7. HENTIKAN WAKTU (admin/superadmin) ---
// Calon yang masih MENUNGGU_PEMBAYARAN langsung dijadikan KEDALUWARSA. Edge Function hentikan-waktu.
export const hentikanWaktuPendaftar = (registrationId) =>
  invokeEdge("hentikan-waktu", { registrationId });
