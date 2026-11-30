import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import {
  createPengajar,
  updatePengajar,
  setPengajarStatus,
  deletePengajar,
  resetUserPassword,
  getPengajarPassword,
  resetPengajarPassword,
  buildPengajarCredentialsCsv,
} from "../../services/adminServices";
import { downloadCsv } from "../../services/wbImport";
import { suggestUsernamePengajar } from "../../utils/wbLogin";

const EMPTY_FORM = { nama: "", username: "", emailKontak: "" };

const PengajarManagementPage = () => {
  const { currentUser } = useAuth();
  const [listPengajar, setListPengajar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [usernameTouched, setUsernameTouched] = useState(false);

  const [detailPengajar, setDetailPengajar] = useState(null);
  const [editForm, setEditForm] = useState({
    nama: "",
    emailKontak: "",
    mapelDiampu: "",
    noHp: "",
  });
  const [saving, setSaving] = useState(false);

  // Password pengajar: dibaca admin (viewedPassword) atau baru dibuat/di-reset (credential).
  const [viewedPassword, setViewedPassword] = useState(null);
  const [credential, setCredential] = useState(null);
  const [copied, setCopied] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "users"), where("kd_role", "==", 33));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setListPengajar(
        snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      );
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const takenUsernames = listPengajar.map((p) => p.username).filter(Boolean);

  const handleNamaChange = (value) =>
    setForm((prev) => ({
      ...prev,
      nama: value,
      username: usernameTouched
        ? prev.username
        : suggestUsernamePengajar(value, takenUsernames),
    }));

  const handleUsernameChange = (value) => {
    setUsernameTouched(true);
    setForm((prev) => ({
      ...prev,
      username: value.toLowerCase().replace(/[^a-z0-9._-]/g, ""),
    }));
  };

  const closeCreateModal = () => {
    setIsModalOpen(false);
    setForm(EMPTY_FORM);
    setUsernameTouched(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nama = form.nama.trim();
    try {
      const result = await createPengajar(form, currentUser);
      closeCreateModal();
      setCredential({
        nama,
        username: result.username,
        password: result.password,
      });
    } catch (err) {
      alert("Gagal menambah data pengajar: " + err.message);
    }
  };

  const openDetail = (pengajar) => {
    setDetailPengajar(pengajar);
    setViewedPassword(null);
    setEditForm({
      nama: pengajar.nama || "",
      // Akun lama (login email) belum punya emailKontak: tampilkan email lamanya sebagai kontak.
      emailKontak:
        pengajar.emailKontak ?? (pengajar.username ? "" : pengajar.email || ""),
      mapelDiampu: pengajar.mapelDiampu || "",
      noHp: pengajar.noHp || "",
    });
  };

  const closeDetail = () => {
    setDetailPengajar(null);
    setViewedPassword(null);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePengajar(detailPengajar.id, editForm, currentUser);
      closeDetail();
    } catch (err) {
      alert("Gagal memperbarui data pengajar: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    setSaving(true);
    try {
      const nextStatus = await setPengajarStatus(detailPengajar, currentUser);
      setDetailPengajar({ ...detailPengajar, status: nextStatus });
    } catch (err) {
      alert("Gagal mengubah status pengajar: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        `Hapus data ${detailPengajar.nama} dari sistem? Akses pengajar ini ke aplikasi akan langsung dicabut.`,
      )
    )
      return;
    setSaving(true);
    try {
      await deletePengajar(detailPengajar, currentUser);
      closeDetail();
    } catch (err) {
      alert("Gagal menghapus data pengajar: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleViewPassword = async () => {
    setSaving(true);
    try {
      const pwd = await getPengajarPassword(detailPengajar);
      setViewedPassword(pwd || "(tidak tersimpan)");
    } catch (err) {
      alert("Gagal membaca password: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePassword = async () => {
    if (
      !confirm(
        `Buat password baru untuk ${detailPengajar.nama}? Password lama akan langsung tidak berlaku.`,
      )
    )
      return;
    setSaving(true);
    try {
      const newPwd = await resetPengajarPassword(detailPengajar, currentUser);
      setViewedPassword(null);
      setCredential({
        nama: detailPengajar.nama,
        username: detailPengajar.username,
        password: newPwd,
      });
    } catch (err) {
      alert("Gagal membuat password baru: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetEmail = async () => {
    if (!confirm(`Kirim email reset password ke ${detailPengajar.email}?`))
      return;
    setSaving(true);
    try {
      await resetUserPassword(detailPengajar, currentUser, "MANAJEMEN_PENGAJAR");
      alert("Email reset password telah dikirim ke " + detailPengajar.email);
    } catch (err) {
      alert("Gagal mengirim email reset: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const copyCredential = async () => {
    if (!credential) return;
    const text = `PKBM KARTINI\nNama: ${credential.nama}\nUsername: ${credential.username}\nPassword: ${credential.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert("Salin manual:\n\n" + text);
    }
  };

  const closeCredential = () => {
    setCredential(null);
    setCopied(false);
  };

  const handleExportCsv = async () => {
    setExportBusy(true);
    try {
      const csv = await buildPengajarCredentialsCsv(listPengajar);
      downloadCsv(
        csv,
        `kredensial-pengajar-${new Date().toISOString().slice(0, 10)}.csv`,
      );
    } catch (err) {
      alert("Gagal menyusun CSV: " + err.message);
    } finally {
      setExportBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Data Pengajar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola data tutor dan tenaga pengajar PKBM KARTINI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportCsv}
            disabled={exportBusy || listPengajar.length === 0}
            className="border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold px-4 py-2.5 rounded-xl text-sm transition-all disabled:opacity-50"
          >
            {exportBusy ? "Menyiapkan…" : "Ekspor Kredensial (CSV)"}
          </button>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm shadow transition-all flex items-center justify-center space-x-2"
        >
          <FontAwesomeIcon icon={faPlus} className="w-3.5 h-3.5" />
          <span>Tambah Pengajar</span>
        </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">Nama Lengkap</th>
                <th className="px-4 py-4">Mapel Diampu</th>
                <th className="px-4 py-4">Login / Kontak</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-6 py-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-slate-400">
                    Memuat data pengajar...
                  </td>
                </tr>
              ) : listPengajar.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-slate-400">
                    Belum ada data pengajar.
                  </td>
                </tr>
              ) : (
                listPengajar.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-4 font-semibold text-slate-800 dark:text-slate-100">
                      {p.nama}
                    </td>
                    <td className="px-4 py-4">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {p.mapelDiampu || "-"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600 dark:text-slate-300">
                      <p
                        className={
                          p.username
                            ? "text-base font-mono font-bold text-slate-800 dark:text-slate-100"
                            : ""
                        }
                      >
                        {p.username ? `Username: ${p.username}` : p.email}
                      </p>
                      <p className="text-slate-400">
                        {[p.emailKontak, p.noHp].filter(Boolean).join(" · ") ||
                          "-"}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          p.status !== false
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {p.status !== false ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => openDetail(p)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Tambah Pengajar
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  type="text"
                  value={form.nama}
                  onChange={(e) => handleNamaChange(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Username Login
                </label>
                <input
                  required
                  type="text"
                  autoCapitalize="none"
                  minLength={3}
                  maxLength={30}
                  value={form.username}
                  onChange={(e) => handleUsernameChange(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Disarankan dari nama, bisa diubah. Pengajar login memakai
                  username + password, seperti Warga Belajar. Password dibuat
                  otomatis setelah disimpan.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Email Kontak (opsional)
                </label>
                <input
                  type="email"
                  value={form.emailKontak}
                  onChange={(e) =>
                    setForm({ ...form, emailKontak: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Hanya untuk kontak, bukan untuk login. Mapel diampu &amp; nomor
                  HP bisa dilengkapi lewat Detail setelah akun dibuat.
                </p>
              </div>
              <div className="flex justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {credential && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Akun Login Pengajar
            </h2>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2 text-sm">
              <p>
                <span className="text-slate-400">Nama:</span>{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {credential.nama}
                </span>
              </p>
              <p>
                <span className="text-slate-400">Username:</span>{" "}
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {credential.username}
                </span>
              </p>
              <p>
                <span className="text-slate-400">Password:</span>{" "}
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {credential.password}
                </span>
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catat / bagikan ke pengajar. Password tetap bisa dibaca lagi lewat
              Detail pengajar.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={copyCredential}
                className="px-4 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copied ? "Tersalin" : "Salin"}
              </button>
              <button
                type="button"
                onClick={closeCredential}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {detailPengajar && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Detail Pengajar
              </h2>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  detailPengajar.status !== false
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {detailPengajar.status !== false ? "Aktif" : "Nonaktif"}
              </span>
            </div>
            <form onSubmit={handleUpdate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  type="text"
                  value={editForm.nama}
                  onChange={(e) =>
                    setEditForm({ ...editForm, nama: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Email Kontak
                </label>
                <input
                  type="email"
                  value={editForm.emailKontak}
                  onChange={(e) =>
                    setEditForm({ ...editForm, emailKontak: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
                <p className="mt-1 text-[11px] text-amber-600">
                  Hanya kontak. Login pengajar tidak berubah dari sini.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mata Pelajaran Diampu
                </label>
                <input
                  required
                  type="text"
                  value={editForm.mapelDiampu}
                  onChange={(e) =>
                    setEditForm({ ...editForm, mapelDiampu: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nomor HP
                </label>
                <input
                  type="tel"
                  value={editForm.noHp}
                  onChange={(e) =>
                    setEditForm({ ...editForm, noHp: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
              </div>
              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleToggleStatus}
                  className={`px-3 py-2 text-xs font-bold rounded-lg disabled:opacity-60 ${
                    detailPengajar.status !== false
                      ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                      : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  }`}
                >
                  {detailPengajar.status !== false ? "Nonaktifkan" : "Aktifkan"}
                </button>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={closeDetail}
                    className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 font-semibold"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-60"
                  >
                    {saving ? "Menyimpan…" : "Simpan"}
                  </button>
                </div>
              </div>
            </form>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              {detailPengajar.username ? (
                <>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Username login:{" "}
                    <span className="font-mono text-lg font-bold text-slate-800 dark:text-slate-100">
                      {detailPengajar.username}
                    </span>
                  </p>
                  {viewedPassword && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Password:{" "}
                      <span className="font-mono text-lg font-bold text-slate-800 dark:text-slate-100">
                        {viewedPassword}
                      </span>
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleViewPassword}
                    className="w-full px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Lihat Password
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleGeneratePassword}
                    className="w-full px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Buat Password Baru
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleResetEmail}
                  className="w-full px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  Kirim Email Reset Password
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="w-full px-4 py-2 text-sm font-bold text-rose-700 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-60"
              >
                Hapus Data Pengajar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default PengajarManagementPage;
