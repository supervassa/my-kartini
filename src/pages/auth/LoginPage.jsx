import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { messageFromAuthError } from "../../lib/authErrors.js";
import { invokeEdge } from "../../lib/edge.js";
import { useAuth } from "../../context/AuthContext";
import LogoPKBM from "../../assets/logo.png"; // Pastikan path dan file logo benar
import { CONTACT_INFO } from "../../config/contactInfo";
import { landingHref } from "../../config/siteHosts";

// Saat true, halaman login ditutup sementara dan menampilkan pesan perbaikan.
// Ubah ke false untuk membuka kembali login. Sesi yang sudah aktif tidak terpengaruh.
const LOGIN_MAINTENANCE = false;

// Saat false, tombol Google Sign-In dan divider-nya disembunyikan.
// Ubah ke true untuk menampilkannya lagi. Logika loginWithGoogle tetap utuh.
const SHOW_GOOGLE_LOGIN = false;

const LoginMaintenance = () => (
  <div className="font-sans text-gray-800 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
    <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 overflow-hidden">
      <div className="bg-[#0b1f3d] py-6 px-8 flex flex-col items-center">
        <img
          src={LogoPKBM}
          alt="Logo PKBM KARTINI"
          className="w-16 h-16 object-contain mb-3 bg-white rounded-full p-1"
        />
        <h2 className="text-xl font-bold text-white text-center">
          Halaman Login Sedang Dalam Perbaikan
        </h2>
      </div>

      <div className="p-8 space-y-5 text-sm leading-relaxed">
        <p className="text-gray-700 dark:text-slate-300">
          Login untuk Warga Belajar, Pengajar, dan Staf sementara tidak dapat
          digunakan karena sistem sedang diperbaiki. Kami belum dapat
          memastikan kapan perbaikan selesai, jadi silakan coba lagi nanti.
        </p>

        <div className="rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 p-4 space-y-2">
          <p className="font-semibold text-blue-800 dark:text-blue-300">
            Yang masih bisa dilakukan:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-blue-900 dark:text-blue-200">
            <li>
              Calon Warga Belajar baru dapat mengisi formulir pendaftaran di{" "}
              <Link to="/daftar" className="font-semibold underline">
                halaman pendaftaran
              </Link>
              .
            </li>
            <li>
              Calon Warga Belajar yang sudah mendaftar dapat login di{" "}
              <Link to="/pendaftaran/login" className="font-semibold underline">
                halaman login calon
              </Link>
              .
            </li>
          </ul>
        </div>

        <p className="text-gray-700 dark:text-slate-300">
          Untuk keperluan mendesak, silakan datang langsung ke{" "}
          <span className="font-semibold">{CONTACT_INFO.addressOneLine}</span>.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <a
            href={landingHref("/")}
            className="flex-1 text-center px-5 py-2.5 rounded-lg bg-[#0b1f3d] text-white font-semibold hover:bg-blue-900"
          >
            Kembali ke Beranda
          </a>
        </div>
      </div>
    </div>
  </div>
);


// Kegagalan kredensial memakai kalimat khusus per mode (WB pakai Nomor Induk). Error lain
// (jaringan, rate limit, akun belum aktif) memakai pesan dari authErrors.
const loginErrorMessage = (err, credentialMsg) => {
  const msg = messageFromAuthError(err);
  return msg === "Email atau password salah." ? credentialMsg : msg;
};

const readInitialMode = () => {
  try {
    return localStorage.getItem("loginMode") === "staf" ? "staf" : "wb";
  } catch {
    return "wb";
  }
};

const LoginPage = () => {
  // "wb" = login Warga Belajar pakai Nomor Induk; "staf" = Pengajar & Staf pakai username/email.
  const [mode, setMode] = useState(readInitialMode);

  // State untuk form
  const [nomorInduk, setNomorInduk] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // State untuk status UI
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // State untuk modal lupa password
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetTipe, setResetTipe] = useState("wb"); // wb | pengajar
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetStatus, setResetStatus] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const navigate = useNavigate();
  const {
    loginWithGoogle,
    loginWithIdentifier,
    loginWithNomorInduk,
    currentUser,
    authError,
    clearAuthError,
  } = useAuth();

  // Efek untuk memantau jika pengguna sudah berhasil login & datanya terbaca
  useEffect(() => {
    if (currentUser) {
      const dashboardByRole = {
        superadmin: "/superadmin/dashboard",
        admin: "/admin/dashboard",
        pengajar: "/pengajar/dashboard",
        wb: "/wb/dashboard",
        calon_wb: "/pendaftaran/tagihan",
      };

      navigate(dashboardByRole[currentUser.role] ?? "/unauthorized", {
        replace: true,
      });
    }
  }, [currentUser, navigate]);

  // authError = sesi ditolak AuthContext (akun nonaktif / lulus / masa pembayaran habis).
  const shownError = errorMsg || authError;
  const busy = isLoading && !authError;

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    try {
      localStorage.setItem("loginMode", next);
    } catch {
      // localStorage tidak tersedia — abaikan, mode tetap jalan untuk sesi ini.
    }
    setErrorMsg("");
    setPassword("");
    setShowPassword(false);
    clearAuthError();
  };

  const handleWbLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");
    clearAuthError();
    try {
      await loginWithNomorInduk(nomorInduk.trim(), password);
      // Redirect otomatis diurus oleh useEffect di atas jika berhasil
    } catch (err) {
      setErrorMsg(
        loginErrorMessage(err, "Nomor Induk atau Password salah. Coba lagi."),
      );
      setIsLoading(false);
    }
  };

  const handleStafLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");
    clearAuthError();
    try {
      await loginWithIdentifier(identifier, password);
      // Redirect otomatis diurus oleh useEffect di atas jika berhasil
    } catch (err) {
      setErrorMsg(
        loginErrorMessage(
          err,
          "Username/Email atau Password salah, atau akun tidak terdaftar.",
        ),
      );
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setErrorMsg("");
    clearAuthError();
    try {
      await loginWithGoogle();
      // Redirect otomatis diurus oleh useEffect di atas jika berhasil
    } catch (err) {
      setErrorMsg(messageFromAuthError(err));
      setIsLoading(false);
    }
  };

  const openResetModal = () => {
    const dariWb = mode === "wb";
    setResetTipe(dariWb ? "wb" : "pengajar");
    setResetIdentifier(dariWb ? nomorInduk : identifier);
    setResetStatus("");
    setResetError("");
    setIsResetOpen(true);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetLoading(true);
    setResetStatus("");
    setResetError("");
    try {
      // Isian berisi "@" diperlakukan sebagai email login staf di server.
      await invokeEdge("minta-reset-password", {
        tipe: resetTipe,
        identifier: resetIdentifier.trim().toLowerCase(),
      });
      setResetStatus("success");
    } catch (err) {
      // Akun yang tidak ada tetap dibalas sukses di server. Yang sampai sini adalah
      // kendala nyata: tanpa email kontak, server belum siap kirim email, dsb.
      setResetError(err.message || "Permintaan gagal. Coba lagi.");
    } finally {
      setResetLoading(false);
    }
  };

  const tabClass = (active) =>
    `flex-1 py-2 sm:py-2.5 px-1 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
      active
        ? "bg-white dark:bg-slate-700 text-[#0b1f3d] dark:text-white shadow-sm"
        : "text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
    }`;

  if (LOGIN_MAINTENANCE) return <LoginMaintenance />;

  return (
    <div className="font-sans text-gray-800 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Container Login */}
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 overflow-hidden">
        {/* Header Form */}
        <div className="bg-[#0b1f3d] py-6 px-8 flex flex-col items-center">
          <img
            src={LogoPKBM}
            alt="Logo PKBM KARTINI"
            className="w-16 h-16 object-contain mb-3 bg-white rounded-full p-1"
          />
          <h2 className="text-2xl font-bold text-white text-center">
            Masuk ke Portal
          </h2>
          <p className="text-sm text-gray-300 mt-1 text-center">
            {mode === "wb"
              ? "Untuk Warga Belajar PKBM KARTINI."
              : "Untuk Pengajar dan Staf PKBM KARTINI."}
          </p>
        </div>

        {/* Form Body */}
        <div className="p-8 space-y-6">
          {/* Pemilih jenis akun. "Calon WB" bukan mode form di sini — langsung
              diarahkan ke halaman login calon pendaftar. */}
          <div className="flex gap-1 p-1 bg-gray-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => switchMode("wb")}
              className={tabClass(mode === "wb")}
            >
              Warga Belajar
            </button>
            <button
              type="button"
              onClick={() => switchMode("staf")}
              className={tabClass(mode === "staf")}
            >
              Pengajar &amp; Staf
            </button>
            <button
              type="button"
              onClick={() => navigate("/pendaftaran/login")}
              className={tabClass(false)}
            >
              Calon WB
            </button>
          </div>

          {/* Tampilkan Pesan Error Jika Ada */}
          {shownError && (
            <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-3 rounded-lg text-sm text-center border border-red-200 dark:border-red-500/30">
              {shownError}
            </div>
          )}

          {mode === "wb" ? (
            <>
              <form onSubmit={handleWbLogin} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                    Nomor Induk
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="username"
                    required
                    value={nomorInduk}
                    onChange={(e) =>
                      setNomorInduk(e.target.value.replace(/\D/g, ""))
                    }
                    className="w-full px-4 py-3 text-lg tracking-wide border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
                    placeholder="Contoh: 202630042"
                  />
                  <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">
                    Nomor Induk dan password diberikan oleh admin PKBM KARTINI.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-3 pr-10 text-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
                      placeholder="Password dari admin"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      tabIndex={-1}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      <FontAwesomeIcon
                        icon={showPassword ? faEyeSlash : faEye}
                        className="w-4 h-4"
                      />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-3 px-4 bg-red-600 text-white text-lg font-bold rounded-lg shadow-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all ${busy ? "opacity-70 cursor-not-allowed" : ""}`}
                >
                  {busy ? "Memproses..." : "Masuk"}
                </button>
              </form>

              <p className="text-center text-sm text-gray-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={openResetModal}
                  className="font-semibold text-red-600 dark:text-red-400 hover:text-red-500"
                >
                  Lupa password?
                </button>
                <br />
                Belum punya email kontak? Hubungi admin PKBM KARTINI.
              </p>
            </>
          ) : (
            <>
              <form onSubmit={handleStafLogin} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                    Username atau Email
                  </label>
                  <input
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
                    placeholder="username atau nama@email.com"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={openResetModal}
                      className="text-xs font-medium text-red-600 dark:text-red-400 hover:text-red-500"
                    >
                      Lupa password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-2 pr-10 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      tabIndex={-1}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      <FontAwesomeIcon
                        icon={showPassword ? faEyeSlash : faEye}
                        className="w-4 h-4"
                      />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 px-4 bg-red-600 text-white font-bold rounded-lg shadow-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all ${busy ? "opacity-70 cursor-not-allowed" : ""}`}
                >
                  {busy ? "Memproses..." : "Masuk"}
                </button>
              </form>

              {SHOW_GOOGLE_LOGIN && (
                <>
                  {/* Divider */}
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-200 dark:border-slate-700"></div>
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-2 bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-400">
                        Atau masuk dengan
                      </span>
                    </div>
                  </div>

                  {/* Tombol Google Sign-In */}
                  <button
                    onClick={handleGoogleLogin}
                    type="button"
                    disabled={busy}
                    className={`w-full flex justify-center items-center py-2.5 px-4 border border-gray-300 dark:border-slate-700 rounded-lg shadow-sm bg-white dark:bg-slate-800 text-sm font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-200 dark:focus:ring-slate-600 transition-all ${busy ? "opacity-70 cursor-not-allowed" : ""}`}
                  >
                    {/* Ikon Google SVG */}
                    <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Google Sign-In
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer Text — akses "Calon WB" kini lewat pemilih jenis akun di atas. */}
        <div className="bg-gray-50 dark:bg-slate-800/50 py-4 px-8 border-t border-gray-100 dark:border-slate-800 text-center">
          <p className="text-sm text-gray-600 dark:text-slate-300">
            Kembali ke{" "}
            <a
              href={landingHref("/")}
              className="font-medium text-red-600 dark:text-red-400 hover:text-red-500"
            >
              Beranda
            </a>
          </p>
        </div>
      </div>

      {/* Modal Lupa Password */}
      {isResetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Reset Password
            </h2>
            {resetStatus === "success" ? (
              <>
                <p className="text-sm text-gray-600 dark:text-slate-300">
                  Jika data akun cocok dan punya email kontak, tautan reset
                  password sudah dikirim ke email tersebut. Cek juga folder spam.
                </p>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setIsResetOpen(false)}
                    className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700"
                  >
                    Tutup
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="flex gap-1 p-1 rounded-lg bg-gray-100 dark:bg-slate-800">
                  {[
                    { id: "wb", label: "Warga Belajar" },
                    { id: "pengajar", label: "Pengajar" },
                  ].map((opsi) => (
                    <button
                      key={opsi.id}
                      type="button"
                      onClick={() => {
                        setResetTipe(opsi.id);
                        setResetIdentifier("");
                        setResetError("");
                      }}
                      className={`flex-1 py-1.5 text-sm font-semibold rounded-md transition ${
                        resetTipe === opsi.id
                          ? "bg-white dark:bg-slate-700 text-[#0b1f3d] dark:text-white shadow-sm"
                          : "text-gray-500 dark:text-slate-400"
                      }`}
                    >
                      {opsi.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                    {resetTipe === "wb" ? "Nomor Induk" : "Username"}
                  </label>
                  <input
                    required
                    type="text"
                    autoComplete="username"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder={
                      resetTipe === "wb" ? "9 digit nomor induk" : "username pengajar"
                    }
                    className="w-full px-4 py-2 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
                  />
                  <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">
                    Tautan reset dikirim ke email kontak di profil Anda. Staf atau
                    admin: isi dengan email login.
                  </p>
                </div>
                {resetError && (
                  <p className="text-sm text-red-600 dark:text-red-400">{resetError}</p>
                )}
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsResetOpen(false)}
                    className="px-4 py-2 text-sm text-gray-600 dark:text-slate-300 font-semibold"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-60"
                  >
                    {resetLoading ? "Mengirim…" : "Kirim Tautan Reset"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
