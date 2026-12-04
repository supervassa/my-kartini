import { useState } from "react";
import { invokeEdge } from "../lib/edge.js";
import { passwordMemenuhi } from "../utils/password.js";
import PasswordChecklist from "./PasswordChecklist.jsx";

// Ganti password sendiri (WB dan pengajar). Password lama diperiksa di server.
const inputCls =
  "w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm outline-none focus:border-red-500 bg-transparent";
const labelCls =
  "block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1";

const GantiPasswordForm = () => {
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [saving, setSaving] = useState(false);
  const [pesan, setPesan] = useState({ tipe: "", teks: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPesan({ tipe: "", teks: "" });
    if (!lama) {
      setPesan({ tipe: "error", teks: "Isi password lama Anda." });
      return;
    }
    if (!passwordMemenuhi(baru)) {
      setPesan({ tipe: "error", teks: "Password baru belum memenuhi syarat." });
      return;
    }
    if (baru !== konfirmasi) {
      setPesan({ tipe: "error", teks: "Konfirmasi password tidak sama." });
      return;
    }
    if (baru === lama) {
      setPesan({
        tipe: "error",
        teks: "Password baru tidak boleh sama dengan password lama.",
      });
      return;
    }
    setSaving(true);
    try {
      await invokeEdge("ganti-password", {
        passwordLama: lama,
        passwordBaru: baru,
      });
      setLama("");
      setBaru("");
      setKonfirmasi("");
      setPesan({
        tipe: "ok",
        teks: "Password berhasil diganti. Pakai password baru saat login berikutnya.",
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message || "Password gagal diganti." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className={labelCls}>Password lama</label>
        <input
          type="password"
          autoComplete="current-password"
          value={lama}
          onChange={(e) => setLama(e.target.value)}
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls}>Password baru</label>
        <input
          type="password"
          autoComplete="new-password"
          value={baru}
          onChange={(e) => setBaru(e.target.value)}
          className={inputCls}
        />
        <PasswordChecklist password={baru} />
      </div>
      <div>
        <label className={labelCls}>Ulangi password baru</label>
        <input
          type="password"
          autoComplete="new-password"
          value={konfirmasi}
          onChange={(e) => setKonfirmasi(e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        {pesan.teks && (
          <p
            role="status"
            className={`text-xs ${
              pesan.tipe === "ok"
                ? "text-green-600 dark:text-green-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {pesan.teks}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="ml-auto px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-60"
        >
          {saving ? "Menyimpan…" : "Ganti Password"}
        </button>
      </div>
    </form>
  );
};

export default GantiPasswordForm;
