import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/db/index.js";
import { messageFromAuthError } from "../../lib/authErrors.js";
import { MIN_PASSWORD, passwordMemenuhi } from "../../utils/password.js";
import PasswordChecklist from "../../components/PasswordChecklist.jsx";
import LogoPKBM from "../../assets/logo.png";

// Halaman tujuan tautan reset password (redirectTo = /reset-password).
// Tautan membuat sesi pemulihan; halaman ini mengganti password lalu menutup sesi itu,
// supaya pengguna login ulang dengan password baru.

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState("checking"); // checking | ready | invalid | done
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setStatus(data.session ? "ready" : "invalid");
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!passwordMemenuhi(password)) {
      setError(
        `Password minimal ${MIN_PASSWORD} karakter dan harus memuat huruf besar, huruf kecil, serta angka.`,
      );
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi password tidak sama.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut();
      setStatus("done");
    } catch (err) {
      setError(messageFromAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    "w-full px-4 py-2 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all";

  return (
    <div className="font-sans text-gray-800 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen flex flex-col justify-center items-center py-12 px-4">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div className="bg-[#0b1f3d] py-6 px-8 flex flex-col items-center">
          <img
            src={LogoPKBM}
            alt="Logo PKBM KARTINI"
            className="w-16 h-16 object-contain mb-3 bg-white rounded-full p-1"
          />
          <h2 className="text-2xl font-bold text-white text-center">Buat Password Baru</h2>
        </div>

        <div className="p-8 space-y-6">
          {status === "checking" && (
            <p className="text-sm text-center text-gray-500 dark:text-slate-400">Memeriksa tautan...</p>
          )}

          {status === "invalid" && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-red-600 dark:text-red-400">
                Tautan tidak valid atau sudah kedaluwarsa. Minta tautan reset baru dari admin atau dari halaman login.
              </p>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="text-sm font-semibold text-amber-600 hover:underline"
              >
                Kembali ke halaman login
              </button>
            </div>
          )}

          {status === "ready" && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-3 rounded-lg text-sm text-center border border-red-200 dark:border-red-500/30">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                  Password baru
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                  placeholder={`Minimal ${MIN_PASSWORD} karakter`}
                />
                <PasswordChecklist password={password} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                  Ulangi password baru
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputClass}
                />
                {confirm && confirm !== password && (
                  <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                    Konfirmasi belum sama dengan password baru.
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#0b1f3d] hover:bg-[#15345f] text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-60"
              >
                {busy ? "Menyimpan..." : "Simpan password"}
              </button>
            </form>
          )}

          {status === "done" && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-gray-700 dark:text-slate-300">
                Password berhasil diganti. Silakan login dengan password baru.
              </p>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="w-full bg-[#0b1f3d] hover:bg-[#15345f] text-white font-semibold py-2.5 rounded-lg transition"
              >
                Ke halaman login
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
