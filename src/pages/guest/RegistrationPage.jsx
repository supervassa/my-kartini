import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/guest/Navbar";
import Footer from "../../components/guest/Footer";
import DateField from "../../components/common/DateField";
import { messageFromEdgeError } from "../../lib/authErrors.js";
import SelectField from "../../components/common/SelectField";
import { liveQuery } from "../../lib/db/index.js";
import useI18n from "../../i18n/useI18n";
import { formatTanggalPanjang } from "../../utils/tanggal";
import {
  REGISTRATION_DEADLINE_HOURS,
  getPeriodePendaftaran,
  submitRegistration,
} from "../../services/registrationServices";
import {
  hariIniWib,
  statusPendaftaran,
} from "../../../supabase/functions/_shared/periodePendaftaran.js";

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const EMPTY = {
  namaLengkap: "",
  nik: "",
  nisn: "",
  tempatLahir: "",
  tanggalLahir: "",
  jenisKelamin: "",
  alamat: "",
  noHp: "",
  email: "",
};

const inputCls =
  "w-full p-2 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded focus:ring-red-500 focus:border-red-500";

// Pesan saat formulir belum dibuka, sudah ditutup, atau jadwalnya belum diatur.
const JadwalTutup = ({ status, periode }) => {
  const { t, lang } = useI18n();
  const rentang = periode
    ? t("{mulai} s.d. {selesai}", {
        mulai: formatTanggalPanjang(periode.opensOn, "-", lang),
        selesai: formatTanggalPanjang(periode.closesOn, "-", lang),
      })
    : "";
  const judul =
    status === "belum-buka"
      ? t("Pendaftaran belum dibuka")
      : status === "ditutup"
        ? t("Pendaftaran sudah ditutup")
        : t("Jadwal pendaftaran belum ditetapkan");
  return (
    <div className="text-center space-y-3 py-4">
      <div className="mx-auto w-14 h-14 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-2xl font-bold">
        !
      </div>
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">
        {judul}
      </h2>
      <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md mx-auto">
        {status === "belum-buka" &&
          t("Formulir pendaftaran dibuka pada periode {rentang}.", { rentang })}
        {status === "ditutup" &&
          t(
            "Periode pendaftaran {rentang} sudah berakhir. Pantau informasi dari PKBM KARTINI untuk jadwal berikutnya.",
            { rentang },
          )}
        {status === "belum-diatur" && t("Silakan cek kembali nanti.")}
      </p>
    </div>
  );
};

const RegistrationPage = () => {
  const { t, lang } = useI18n();
  const [formData, setFormData] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [doneEmail, setDoneEmail] = useState("");
  // undefined = belum dimuat; null = admin belum mengatur periode.
  const [periode, setPeriode] = useState(undefined);
  const [periodeError, setPeriodeError] = useState("");

  // Jadwal ikut berubah realtime saat admin membuka/menutup pendaftaran.
  useEffect(
    () =>
      liveQuery({
        tables: ["registration_periods"],
        load: getPeriodePendaftaran,
        onData: (p) => {
          setPeriode(p);
          setPeriodeError("");
        },
        onError: () =>
          setPeriodeError(
            t("Jadwal pendaftaran gagal dimuat. Muat ulang halaman ini."),
          ),
      }),
    [t],
  );

  const status =
    periode === undefined ? null : statusPendaftaran(periode, hariIniWib());

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const { email } = await submitRegistration(formData);
      setDoneEmail(email);
    } catch (err) {
      // Error Edge Function (ada err.code, mis. email-taken) sudah berbahasa Indonesia.
      const msg = messageFromEdgeError(err);
      setError(err.code ? msg : t("Pendaftaran gagal: {pesan}", { pesan: msg }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="font-sans text-gray-800 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen flex flex-col transition-colors">
      <Navbar />

      <section className="bg-red-600 py-12 md:py-16 border-b border-red-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-3xl md:text-5xl font-bold mb-4">
            {t("Pendaftaran Warga Belajar")}
          </h1>
          <p className="text-lg text-red-100 max-w-2xl mx-auto">
            {t("Isi data diri Anda. Setelah mendaftar, Anda akan menerima email untuk membuat password, lalu login untuk menyelesaikan pembayaran pendaftaran.")}
          </p>
        </div>
      </section>

      <main className="container mx-auto px-4 py-12 flex-grow">
        <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 rounded-xl shadow-md border border-gray-100 dark:border-slate-800 overflow-hidden">
          <div className="p-8">
            {doneEmail ? (
              <div className="text-center space-y-4">
                <div className="mx-auto w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-2xl font-bold">
                  ✓
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  {t("Pendaftaran berhasil dikirim")}
                </h2>
                <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md mx-auto">
                  {t("Kami telah mengirim email ke")}{" "}
                  <span className="font-semibold">{doneEmail}</span>{" "}
                  {t("berisi tautan untuk membuat password. Buat password Anda, lalu login untuk melihat tagihan dan mengunggah bukti pembayaran.")}
                </p>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  {t("Batas waktu pembayaran: {jam} jam sejak sekarang.", {
                    jam: REGISTRATION_DEADLINE_HOURS,
                  })}
                </p>
                <Link
                  to="/pendaftaran/login"
                  className="inline-block px-6 py-2.5 bg-[#0b1f3d] text-white font-bold rounded-lg hover:bg-blue-900"
                >
                  {t("Ke Halaman Login")}
                </Link>
              </div>
            ) : periodeError ? (
              <p className="text-center text-sm text-red-600 dark:text-red-400">
                {periodeError}
              </p>
            ) : status === null ? (
              <p className="text-center text-sm text-gray-500 dark:text-slate-400">
                {t("Memuat jadwal pendaftaran…")}
              </p>
            ) : status !== "buka" ? (
              <JadwalTutup status={status} periode={periode} />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <p className="text-sm text-gray-700 dark:text-slate-200 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg p-3">
                  {t("Pendaftaran dibuka sampai")}{" "}
                  <span className="font-semibold">
                    {formatTanggalPanjang(periode.closesOn, "-", lang)}
                  </span>
                  {t(".")}
                </p>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white border-b-2 border-gray-100 dark:border-slate-800 pb-2">
                  {t("Data Diri")}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Nama Lengkap *")}
                    </label>
                    <input
                      type="text"
                      name="namaLengkap"
                      required
                      value={formData.namaLengkap}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("NIK *")}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      name="nik"
                      required
                      value={formData.nik}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("NISN (Opsional)")}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      name="nisn"
                      value={formData.nisn}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Tempat Lahir *")}
                    </label>
                    <input
                      type="text"
                      name="tempatLahir"
                      required
                      value={formData.tempatLahir}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Tanggal Lahir *")}
                    </label>
                    <DateField
                      name="tanggalLahir"
                      required
                      value={formData.tanggalLahir}
                      onChange={(iso) =>
                        setFormData((f) => ({ ...f, tanggalLahir: iso }))
                      }
                      max={TODAY_ISO}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Jenis Kelamin *")}
                    </label>
                    <SelectField
                      name="jenisKelamin"
                      required
                      value={formData.jenisKelamin}
                      onChange={(val) =>
                        setFormData((f) => ({ ...f, jenisKelamin: val }))
                      }
                      options={[
                        { value: "L", label: t("Laki-laki") },
                        { value: "P", label: t("Perempuan") },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Nomor HP / WhatsApp *")}
                    </label>
                    <input
                      type="tel"
                      name="noHp"
                      required
                      value={formData.noHp}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Alamat Lengkap *")}
                    </label>
                    <textarea
                      name="alamat"
                      rows="3"
                      required
                      value={formData.alamat}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                      {t("Email Aktif *")}
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      className={inputCls}
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                      {t("Email ini menjadi username Anda dan tujuan tautan pembuatan password.")}
                    </p>
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-3 rounded-lg text-sm border border-red-200 dark:border-red-500/30">
                    {error}
                  </div>
                )}

                <div className="pt-4 border-t border-gray-200 dark:border-slate-800">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full md:w-auto px-8 py-3 bg-[#0b1f3d] text-white font-bold rounded-lg shadow hover:bg-blue-900 transition-colors disabled:opacity-60"
                  >
                    {submitting ? t("Memproses…") : t("Kirim Formulir Pendaftaran")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default RegistrationPage;
