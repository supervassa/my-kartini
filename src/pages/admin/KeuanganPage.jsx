import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faPen, faTrash } from "@fortawesome/free-solid-svg-icons";
import { liveQuery, listRows } from "../../lib/db/index.js";
import { useAuth } from "../../context/AuthContext";
import DateField from "../../components/common/DateField";
import SelectField from "../../components/common/SelectField";
import { formatTanggal } from "../../utils/tanggal";
import {
  createTagihan,
  updateTagihan,
  updateTagihanStatus,
  deleteTagihan,
} from "../../services/adminServices";

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const KeuanganPage = () => {
  const { currentUser } = useAuth();
  const [wbList, setWbList] = useState([]);
  const [tagihan, setTagihan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [filter, setFilter] = useState("SEMUA");
  const [form, setForm] = useState({
    wbId: "",
    nama: "",
    keterangan: "SPP Bulanan",
    jumlah: "",
    jatuhTempo: "",
  });

  const emptyForm = {
    wbId: "",
    nama: "",
    keterangan: "SPP Bulanan",
    jumlah: "",
    jatuhTempo: "",
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (t) => {
    setEditingId(t.id);
    setForm({
      wbId: t.wbId || "",
      nama: t.nama || "",
      keterangan: t.keterangan || "",
      jumlah: t.jumlah ?? "",
      jatuhTempo: t.jatuhTempo || "",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  useEffect(() => {
    const stopWB = liveQuery({
      tables: ["users"],
      load: () => listRows("users", (q) => q.eq("kd_role", 22)),
      onData: (rows) => setWbList(rows),
      onError: (err) => console.error(err),
    });
    const stopTagihan = liveQuery({
      tables: ["invoices"],
      load: () =>
        listRows("invoices", (q) => q.order("created_at", { ascending: false })),
      onData: (rows) => {
        setTagihan(rows);
        setLoading(false);
      },
      onError: (err) => {
        console.error(err);
        setLoading(false);
      },
    });
    return () => {
      stopWB();
      stopTagihan();
    };
  }, []);

  const handleWBChange = (wbId) => {
    const wb = wbList.find((item) => item.id === wbId);
    setForm({ ...form, wbId, nama: wb?.nama || "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, jumlah: Number(form.jumlah) };
      if (editingId) {
        await updateTagihan(editingId, payload, currentUser);
      } else {
        await createTagihan(payload, currentUser);
      }
      closeModal();
    } catch (err) {
      alert(
        `Gagal ${editingId ? "memperbarui" : "menambah"} tagihan: ` +
          err.message,
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleLunas = async (item) => {
    setProcessingId(item.id);
    try {
      await updateTagihanStatus(
        item.id,
        item.status === "LUNAS" ? "BELUM_LUNAS" : "LUNAS",
        currentUser,
        item,
      );
    } catch (err) {
      alert("Gagal memperbarui status tagihan: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (item) => {
    if (
      !confirm(
        `Hapus tagihan "${item.keterangan}" milik ${item.nama} (${formatRupiah(item.jumlah)})? Tindakan ini tidak dapat dibatalkan.`,
      )
    )
      return;
    setProcessingId(item.id);
    try {
      await deleteTagihan(item.id, currentUser, item);
    } catch (err) {
      alert("Gagal menghapus tagihan: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const lunasCount = tagihan.filter((t) => t.status === "LUNAS").length;
  const belumLunasCount = tagihan.length - lunasCount;
  const tagihanTampil =
    filter === "SEMUA"
      ? tagihan
      : tagihan.filter((t) =>
          filter === "LUNAS"
            ? t.status === "LUNAS"
            : t.status !== "LUNAS",
        );

  const filterTabs = [
    { key: "SEMUA", label: "Semua", count: tagihan.length },
    { key: "BELUM_LUNAS", label: "Belum Lunas", count: belumLunasCount },
    { key: "LUNAS", label: "Lunas", count: lunasCount },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Informasi Tagihan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola tagihan SPP dan pembayaran Warga Belajar.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm shadow transition-all flex items-center justify-center space-x-2"
        >
          <FontAwesomeIcon icon={faPlus} className="w-3.5 h-3.5" />
          <span>Tambah Tagihan</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              filter === tab.key
                ? "bg-red-600 border-red-600 text-white shadow"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            {tab.label}
            <span
              className={`ml-2 px-1.5 py-0.5 rounded-md text-xs ${
                filter === tab.key
                  ? "bg-white/20"
                  : "bg-slate-100 dark:bg-slate-800"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">Nama WB</th>
                <th className="px-4 py-4">Keterangan</th>
                <th className="px-4 py-4">Jumlah</th>
                <th className="px-4 py-4">Jatuh Tempo</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-6 py-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-slate-400">
                    Memuat data tagihan...
                  </td>
                </tr>
              ) : tagihanTampil.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-slate-400">
                    {tagihan.length === 0
                      ? "Belum ada data tagihan."
                      : "Tidak ada tagihan pada kelompok ini."}
                  </td>
                </tr>
              ) : (
                tagihanTampil.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-4 font-semibold text-slate-800 dark:text-slate-100">
                      {t.nama}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600 dark:text-slate-300">
                      {t.keterangan}
                    </td>
                    <td className="px-4 py-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {formatRupiah(t.jumlah)}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                      {formatTanggal(t.jatuhTempo)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${t.status === "LUNAS" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                      >
                        {t.status === "LUNAS" ? "Lunas" : "Belum Lunas"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          disabled={processingId === t.id}
                          onClick={() => toggleLunas(t)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                        >
                          {t.status === "LUNAS"
                            ? "Tandai Belum Lunas"
                            : "Tandai Lunas"}
                        </button>
                        <button
                          disabled={processingId === t.id}
                          onClick={() => openEditModal(t)}
                          title="Edit tagihan"
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                        >
                          <FontAwesomeIcon icon={faPen} className="w-3 h-3" />
                        </button>
                        <button
                          disabled={processingId === t.id}
                          onClick={() => handleDelete(t)}
                          title="Hapus tagihan"
                          className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-60"
                        >
                          <FontAwesomeIcon icon={faTrash} className="w-3 h-3" />
                        </button>
                      </div>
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
              {editingId ? "Edit Tagihan" : "Tambah Tagihan"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Warga Belajar
                </label>
                <SelectField
                  required
                  value={form.wbId}
                  onChange={handleWBChange}
                  placeholder="Pilih WB..."
                  options={wbList.map((wb) => ({ value: wb.id, label: wb.nama }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Keterangan
                </label>
                <input
                  required
                  type="text"
                  value={form.keterangan}
                  onChange={(e) =>
                    setForm({ ...form, keterangan: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Jumlah (Rp)
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  value={form.jumlah}
                  onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:border-red-500 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Jatuh Tempo
                </label>
                <DateField
                  required
                  value={form.jatuhTempo}
                  onChange={(iso) => setForm({ ...form, jatuhTempo: iso })}
                  clearable={false}
                />
              </div>
              <div className="flex justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export default KeuanganPage;
