import { useEffect, useState } from "react";
import { getRow, liveQuery } from "../../lib/db/index.js";
import DateField from "../common/DateField";
import SelectField from "../common/SelectField";
import { updateOwnWBProfile } from "../../services/wbServices";
import { FIELD_PROFIL_WAJIB, profilWbLengkap } from "../../utils/profilWb.js";

// Popup wajib untuk WB yang profilnya belum lengkap. Tidak bisa ditutup sampai lengkap.
const JENIS_KELAMIN_OPTIONS = ["Laki-laki", "Perempuan"];
const AGAMA_OPTIONS = [
  "Islam",
  "Kristen",
  "Katolik",
  "Hindu",
  "Buddha",
  "Konghucu",
  "Lainnya",
];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const todayISO = new Date().toISOString().slice(0, 10);

// Isian awal diambil dari data pertama. Perubahan realtime berikutnya tidak menimpa ketikan.
const seedForm = (row) => ({
  emailKontak: row.emailKontak || "",
  noHp: row.noHp || "",
  jenisKelamin: row.jenisKelamin || "",
  agama: row.agama || "",
  tempatLahir: row.tempatLahir || "",
  tanggalLahir: row.tanggalLahir || "",
  alamat: row.alamat || "",
  sekolahAsal: row.sekolahAsal || "",
  namaAyah: row.namaAyah || "",
  namaIbu: row.namaIbu || "",
});

const inputCls =
  "w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm outline-none focus:border-red-500 bg-white dark:bg-slate-800";
const labelCls =
  "block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1";
const wajib = <span className="text-red-600">*</span>;

const LengkapiProfilModal = ({ uid, currentUser }) => {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!uid) return undefined;
    return liveQuery({
      tables: ["users"],
      load: () => getRow("users", uid),
      onData: (row) => {
        if (!row) return;
        setData(row);
        setForm((f) => f ?? seedForm(row));
      },
      onError: (err) => console.error(err),
    });
  }, [uid]);

  if (!uid || !data || !form || profilWbLengkap(data)) return null;

  const set = (kunci) => (e) => setForm((f) => ({ ...f, [kunci]: e.target.value }));
  const setPilihan = (kunci) => (val) => setForm((f) => ({ ...f, [kunci]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const kosong = FIELD_PROFIL_WAJIB.some((kunci) => !String(form[kunci] ?? "").trim());
    if (kosong) {
      setError("Lengkapi semua kolom yang bertanda *.");
      return;
    }
    if (!EMAIL_RE.test(form.emailKontak.trim())) {
      setError("Format email kontak belum benar.");
      return;
    }
    setSaving(true);
    try {
      // Data lama ikut dikirim supaya kolom lain tidak ikut terhapus.
      await updateOwnWBProfile(uid, { ...data, ...form }, currentUser);
      const terbaru = await getRow("users", uid);
      if (terbaru) setData(terbaru);
    } catch (err) {
      setError("Gagal menyimpan: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lengkapi-profil-judul"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-6 space-y-4"
      >
        <div>
          <h2
            id="lengkapi-profil-judul"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            Lengkapi profil Anda
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Sebelum memakai aplikasi, lengkapi data berikut. Email kontak dipakai
            untuk mengirim tautan reset password.
          </p>
        </div>

        <div>
          <label className={labelCls}>Email kontak {wajib}</label>
          <input
            type="email"
            value={form.emailKontak}
            onChange={set("emailKontak")}
            className={inputCls}
            autoComplete="email"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Nomor HP {wajib}</label>
            <input
              type="tel"
              value={form.noHp}
              onChange={set("noHp")}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Jenis kelamin {wajib}</label>
            <SelectField
              value={form.jenisKelamin}
              onChange={setPilihan("jenisKelamin")}
              placeholder="Pilih"
              options={JENIS_KELAMIN_OPTIONS}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Agama {wajib}</label>
            <SelectField
              value={form.agama}
              onChange={setPilihan("agama")}
              placeholder="Pilih"
              options={AGAMA_OPTIONS}
            />
          </div>
          <div>
            <label className={labelCls}>Tempat lahir {wajib}</label>
            <input
              type="text"
              value={form.tempatLahir}
              onChange={set("tempatLahir")}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Tanggal lahir {wajib}</label>
          <DateField
            value={form.tanggalLahir}
            onChange={(iso) => setForm((f) => ({ ...f, tanggalLahir: iso }))}
            max={todayISO}
          />
        </div>

        <div>
          <label className={labelCls}>Alamat {wajib}</label>
          <textarea
            rows={2}
            value={form.alamat}
            onChange={set("alamat")}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Nama ayah {wajib}</label>
            <input
              type="text"
              value={form.namaAyah}
              onChange={set("namaAyah")}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Nama ibu {wajib}</label>
            <input
              type="text"
              value={form.namaIbu}
              onChange={set("namaIbu")}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Sekolah asal (opsional)</label>
          <input
            type="text"
            value={form.sekolahAsal}
            onChange={set("sekolahAsal")}
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          {error ? (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? "Menyimpan…" : "Simpan dan lanjutkan"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default LengkapiProfilModal;
