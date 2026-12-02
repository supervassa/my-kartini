import { useEffect, useState } from "react";
import { ambilStatistikKunjungan } from "../services/kunjunganServices";

// Total dan jumlah hari ini untuk penghitung pengunjung. data = null saat belum dimuat atau gagal.
const useStatistikKunjungan = () => {
  const [data, setData] = useState(null);

  useEffect(() => {
    let aktif = true;
    ambilStatistikKunjungan()
      .then((hasil) => aktif && setData(hasil))
      .catch((err) => console.error("Gagal memuat statistik kunjungan:", err));
    return () => {
      aktif = false;
    };
  }, []);

  return { data };
};

export default useStatistikKunjungan;
