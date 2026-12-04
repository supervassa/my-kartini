import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { updateOwnContact } from "../../services/wbServices";
import GantiPasswordForm from "../../components/GantiPasswordForm.jsx";

const ProfilPengajar = () => {
  const { currentUser } = useAuth();
  const [noHp, setNoHp] = useState(currentUser?.noHp || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const initial =
    (currentUser?.nama || "").trim().charAt(0).toUpperCase() || "P";

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      await updateOwnContact(currentUser.uid, noHp, currentUser);
      setMessage("Nomor HP berhasil diperbarui.");
    } catch (err) {
      setMessage("Gagal memperbarui: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6 max-w-xl">
      {/* Mobile: kartu identitas */}
      <div className="md:hidden flex items-center gap-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5">
        <div className="w-14 h-14 shrink-0 rounded-full bg-red-600 text-white font-bold text-xl flex items-center justify-center">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-slate-900 dark:text-white truncate">
            {currentUser?.nama}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {currentUser?.username || currentUser?.email}
          </p>
        </div>
      </div>

      <div className="hidden md:block">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Profil Saya
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Data diri Anda di PKBM KARTINI.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl md:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-slate-400">Nama Lengkap</p>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
              {currentUser?.nama}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">
              {currentUser?.username ? "Username" : "Email"}
            </p>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
              {currentUser?.username || currentUser?.email}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Mata Pelajaran Diampu</p>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
              {currentUser?.mapelDiampu || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Status Akun</p>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
              {currentUser?.status !== false ? "Aktif" : "Nonaktif"}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Nomor HP
            </label>
            <input
              type="tel"
              value={noHp}
              onChange={(e) => setNoHp(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
            />
          </div>
          <div className="flex items-center justify-between">
            {message && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="ml-auto px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? "Menyimpan…" : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl md:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
        <p className="font-semibold text-slate-800 dark:text-slate-100">
          Ganti Password
        </p>
        <GantiPasswordForm />
      </div>
    </section>
  );
};

export default ProfilPengajar;
