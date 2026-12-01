// Aturan jadwal pendaftaran calon WB. Dipakai bersama oleh frontend (src/) dan
// Edge Function register-calon, supaya keduanya memutuskan hal yang sama.
// Tanggal berformat "YYYY-MM-DD", rentangnya inklusif, dan "hari ini" dihitung menurut WIB.

export const ZONA_WAKTU = "Asia/Jakarta";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isIsoDate = (s) =>
  typeof s === "string" && ISO_DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

// Tanggal hari ini menurut WIB, "YYYY-MM-DD" (tidak bergantung zona waktu perangkat/server).
export const hariIniWib = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONA_WAKTU,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

// Status formulir pada tanggal `hari`:
//   "buka"         hari berada di dalam rentang [opensOn, closesOn]
//   "belum-buka"   hari sebelum opensOn
//   "ditutup"      hari sesudah closesOn
//   "belum-diatur" admin belum mengatur periode
export const statusPendaftaran = (periode, hari = hariIniWib()) => {
  if (!periode || !isIsoDate(periode.opensOn) || !isIsoDate(periode.closesOn)) {
    return "belum-diatur";
  }
  if (hari < periode.opensOn) return "belum-buka";
  if (hari > periode.closesOn) return "ditutup";
  return "buka";
};

// Periode valid: kedua tanggal terisi dan tutup tidak sebelum buka.
export const isPeriodeValid = (opensOn, closesOn) =>
  isIsoDate(opensOn) && isIsoDate(closesOn) && closesOn >= opensOn;
