import { insertRow, listRows, nowIso, updateRow } from "../lib/db/index.js";
import { createAuditLog } from "./adminServices";

export const classSessionId = (scheduleId, tanggal) =>
  `${scheduleId}_${tanggal}`;

const diffMinutes = (jamMulai, jamSelesai) => {
  const [h1, m1] = jamMulai.split(":").map(Number);
  const [h2, m2] = jamSelesai.split(":").map(Number);
  return h2 * 60 + m2 - (h1 * 60 + m1);
};

// Pengajar tap "Mulai Mengajar": buka jendela presensi WB untuk jadwal ini hari ini,
// sekaligus foto+lokasi yang dikirim jadi bukti kehadiran pengajar sendiri.
// ID deterministik ({scheduleId}_{tanggal}). Sesi kedua untuk hari yang sama gagal
// karena primary key (23505), jadi tidak ada sesi dobel walau tombolnya ditekan dua kali.
export const startClassSession = async (
  schedule,
  tanggal,
  currentUser,
  { fotoBase64, lokasi },
) => {
  const id = classSessionId(schedule.id, tanggal);
  const durasiMenit = diffMinutes(schedule.jamMulai, schedule.jamSelesai);

  try {
    await insertRow("class_sessions", {
      id,
      scheduleId: schedule.id,
      namaMapel: schedule.namaMapel,
      paket: schedule.paket,
      hari: schedule.hari,
      tanggal,
      durasiMenit,
      pengajarId: currentUser.uid,
      pengajarNama: currentUser.nama,
      lokasi,
      fotoBase64,
      startedAt: nowIso(),
    });
  } catch (err) {
    if (err?.code === "23505") {
      throw new Error("Sesi untuk kelas ini sudah dimulai sebelumnya.", { cause: err });
    }
    throw err;
  }

  await createAuditLog(currentUser, "CREATE", "SESI_KELAS", id, {
    namaMapel: schedule.namaMapel,
    tanggal,
  });
  return id;
};

// Pengajar tap "Stop" sebelum durasi habis. Kalau lupa stop, sesi tetap jalan sampai
// durasinya habis sendiri — baik lewat Stop atau habis waktu, finalizeAbsentees yang
// benar-benar mencatat kehadiran (lihat di bawah).
export const stopClassSession = async (session, currentUser) => {
  await updateRow("class_sessions", session.id, { stoppedAt: nowIso() });
  await createAuditLog(currentUser, "UPDATE", "SESI_KELAS", session.id, {
    action: "stop",
    namaMapel: session.namaMapel,
  });
};

// Dipanggil sekali setelah sesi berakhir (distop atau durasi habis): WB aktif di paket ini
// yang belum presensi Hadir untuk sesi ini otomatis dicatat Alpa. finalizedAt jadi penanda
// idempoten di guard class_sessions — percobaan kedua otomatis ditolak.
export const finalizeAbsentees = async (
  session,
  wbAktifPaketIni,
  currentUser,
) => {
  const presensi = await listRows("presensi", (q) => q.eq("session_id", session.id));
  const sudahHadir = new Set(presensi.map((p) => p.wbId));
  const absen = wbAktifPaketIni.filter((wb) => !sudahHadir.has(wb.id));

  await updateRow("class_sessions", session.id, { finalizedAt: nowIso() });

  await Promise.all(
    absen.map((wb) =>
      insertRow("presensi", {
        wbId: wb.id,
        nama: wb.nama,
        status: "Alpa",
        tanggal: session.tanggal,
        sessionId: session.id,
        namaMapel: session.namaMapel,
        recordedBy: currentUser.uid,
      }),
    ),
  );

  await createAuditLog(currentUser, "UPDATE_STATUS", "SESI_KELAS", session.id, {
    action: "finalize",
    absentCount: absen.length,
  });
};
