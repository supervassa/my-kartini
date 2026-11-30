import {
  deleteRow,
  insertRow,
  listRows,
  updateRow,
  upsertRow,
} from "../lib/db/index.js";
import { createAuditLog, WB_SELF_EDITABLE_FIELDS } from "./adminServices";
import { isInsidePresensiArea } from "../utils/presensiLokasi";

export const todayISO = () => new Date().toISOString().slice(0, 10);

// Sudah presensi untuk sesi kelas tertentu (bukan "sudah presensi hari ini" secara umum —
// satu WB bisa punya beberapa jadwal/sesi berbeda di hari yang sama).
export const hasCheckedInForSession = async (uid, sessionId) => {
  const rows = await listRows("presensi", (q) =>
    q.eq("wb_id", uid).eq("session_id", sessionId).limit(1),
  );
  return rows.length > 0;
};

// Presensi mandiri WB: hanya bisa selama sesi kelas (class_sessions) masih aktif — lihat
// RLS presensi_insert (is_class_session_active). Wajib foto+lokasi dari CaptureAttendanceModal.
// mode "luring" mewajibkan lokasi di area PKBM (ditegakkan ulang di database).
export const checkinPresensi = async (
  currentUser,
  session,
  { fotoBase64, lokasi, mode = "luring" },
) => {
  const presensiMode = mode === "daring" ? "daring" : "luring";
  if (presensiMode === "luring" && !isInsidePresensiArea(lokasi)) {
    throw new Error("Anda tidak di lokasi presensi");
  }
  const created = await insertRow("presensi", {
    wbId: currentUser.uid,
    nama: currentUser.nama,
    status: "Hadir",
    tanggal: todayISO(),
    sessionId: session.id,
    namaMapel: session.namaMapel,
    lokasi,
    fotoBase64,
    mode: presensiMode,
    recordedBy: currentUser.uid,
  });
  await createAuditLog(currentUser, "CREATE", "PRESENSI", created.id, {
    nama: currentUser.nama,
    status: "Hadir",
    selfCheckin: true,
  });
  return created.id;
};

// WB hanya boleh ubah nomor HP sendiri (RLS + guard users: kolom no_hp).
export const updateOwnContact = async (uid, noHp, currentUser) => {
  await updateRow("users", uid, { noHp });
  await createAuditLog(currentUser, "UPDATE", "PROFIL_WB", uid, { noHp });
};

// WB menyunting profilnya sendiri (halaman Profil). Hanya field biodata yang boleh
// diubah WB (WB_SELF_EDITABLE_FIELDS). NISN, NIK, Program Paket, Tahun Angkatan,
// Tingkat/Kelas, status, email login, nomorInduk DIKUNCI — hanya admin yang bisa
// (ditegakkan ulang oleh guard users_guard di database).
export const updateOwnWBProfile = async (uid, form, currentUser) => {
  const nama = String(form.nama || "").trim();
  if (nama.length < 2) {
    throw new Error("Nama tidak boleh kosong.");
  }

  const payload = { nama };
  for (const key of WB_SELF_EDITABLE_FIELDS) {
    if (key === "nama") continue;
    const val = form[key] == null ? "" : String(form[key]).trim();
    // Kosong dikirim sebagai null (padanan deleteField di Firestore).
    payload[key] = !val ? null : key === "emailKontak" ? val.toLowerCase() : val;
  }

  await updateRow("users", uid, payload);
  await createAuditLog(currentUser, "UPDATE", "PROFIL_WB", uid, { nama });
};

// Foto WB (wb_photos, base64). WB kelola fotonya sendiri di halaman Profil.
export const setOwnWBPhoto = async (uid, base64, currentUser) => {
  await upsertRow("wb_photos", { id: uid, base64 });
  await createAuditLog(currentUser, "UPDATE", "PROFIL_WB", uid, { event: "FOTO" });
};

export const deleteOwnWBPhoto = async (uid, currentUser) => {
  await deleteRow("wb_photos", uid);
  await createAuditLog(currentUser, "UPDATE", "PROFIL_WB", uid, {
    event: "FOTO_HAPUS",
  });
};
