import React, { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { formatTanggal } from "../../utils/tanggal";

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const TagihanWB = () => {
  const { currentUser } = useAuth();
  const [tagihan, setTagihan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("SEMUA");

  useEffect(() => {
    const q = query(
      collection(db, "invoices"),
      where("wbId", "==", currentUser.uid),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTagihan(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });
    return unsubscribe;
  }, [currentUser.uid]);

  const belumLunas = tagihan.filter((t) => t.status !== "LUNAS");
  const totalTunggakan = belumLunas.reduce(
    (sum, t) => sum + (t.jumlah || 0),
    0,
  );

  const tagihanTampil =
    filter === "SEMUA"
      ? tagihan
      : tagihan.filter((t) =>
          filter === "LUNAS" ? t.status === "LUNAS" : t.status !== "LUNAS",
        );
  const filterTabs = [
    { key: "SEMUA", label: "Semua", count: tagihan.length },
    { key: "BELUM_LUNAS", label: "Belum Lunas", count: belumLunas.length },
    {
      key: "LUNAS",
      label: "Lunas",
      count: tagihan.length - belumLunas.length,
    },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="hidden md:block text-2xl font-bold text-slate-900 dark:text-white">
          Informasi Tagihan
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Riwayat dan status pembayaran Anda.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 md:max-w-xs">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 font-bold">
          Rp
        </div>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Total Tunggakan
        </p>
        <p className="text-2xl font-bold text-slate-900 dark:text-white">
          {formatRupiah(totalTunggakan)}
        </p>
        <p className="text-xs text-slate-400 mt-1">
          {belumLunas.length} tagihan belum lunas
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 md:flex-wrap">
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`shrink-0 whitespace-nowrap app-press px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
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

      {/* Mobile: kartu per tagihan */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <p className="text-center py-8 text-sm text-slate-400">
            Memuat data tagihan...
          </p>
        ) : tagihanTampil.length === 0 ? (
          <p className="text-center py-8 text-sm text-slate-400">
            {tagihan.length === 0
              ? "Belum ada tagihan."
              : "Tidak ada tagihan pada kelompok ini."}
          </p>
        ) : (
          tagihanTampil.map((t) => (
            <article
              key={t.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                  {t.keterangan}
                </p>
                <span
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold ${t.status === "LUNAS" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"}`}
                >
                  {t.status === "LUNAS" ? "Lunas" : "Belum Lunas"}
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] text-slate-400">Jatuh tempo</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {formatTanggal(t.jatuhTempo)}
                  </p>
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {formatRupiah(t.jumlah)}
                </p>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop/tablet: tabel */}
      <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">Keterangan</th>
                <th className="px-4 py-4">Jumlah</th>
                <th className="px-4 py-4">Jatuh Tempo</th>
                <th className="px-4 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan="4" className="text-center py-8 text-slate-400">
                    Memuat data tagihan...
                  </td>
                </tr>
              ) : tagihanTampil.length === 0 ? (
                <tr>
                  <td colSpan="4" className="text-center py-8 text-slate-400">
                    {tagihan.length === 0
                      ? "Belum ada tagihan."
                      : "Tidak ada tagihan pada kelompok ini."}
                  </td>
                </tr>
              ) : (
                tagihanTampil.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-4 text-slate-700 dark:text-slate-200">
                      {t.keterangan}
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-800 dark:text-slate-100">
                      {formatRupiah(t.jumlah)}
                    </td>
                    <td className="px-4 py-4 text-slate-500 dark:text-slate-400">
                      {formatTanggal(t.jatuhTempo)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${t.status === "LUNAS" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"}`}
                      >
                        {t.status === "LUNAS" ? "Lunas" : "Belum Lunas"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default TagihanWB;
