import { useEffect, useState } from "react";
import { getDaftarStafPublik } from "../services/stafServices";

// Daftar admin dan pengajar aktif. gagal = true bila pemanggilan ke server gagal.
const useDaftarStafPublik = () => {
  const [staf, setStaf] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let aktif = true;
    getDaftarStafPublik()
      .then((data) => aktif && setStaf(data))
      .catch((err) => {
        console.error("Gagal memuat daftar staf:", err);
        if (aktif) setGagal(true);
      })
      .finally(() => aktif && setLoading(false));
    return () => {
      aktif = false;
    };
  }, []);

  return { staf, loading, gagal };
};

export default useDaftarStafPublik;
