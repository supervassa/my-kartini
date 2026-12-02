import { useEffect, useState } from "react";
import { getJumlahWbAktifPerPaket } from "../services/statistikServices";

// Jumlah warga belajar aktif per paket. data = null saat belum dimuat atau gagal dimuat.
const useJumlahWbAktif = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;
    getJumlahWbAktifPerPaket()
      .then((hasil) => aktif && setData(hasil))
      .catch((err) => console.error("Gagal memuat jumlah WB aktif:", err))
      .finally(() => aktif && setLoading(false));
    return () => {
      aktif = false;
    };
  }, []);

  return { data, loading };
};

export default useJumlahWbAktif;
