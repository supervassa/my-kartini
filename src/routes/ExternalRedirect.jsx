// src/routes/ExternalRedirect.jsx
import { useEffect } from "react";

// Pindah ke domain lain (landing <-> app). replace supaya tombol back
// tidak kembali ke domain yang salah.
const ExternalRedirect = ({ url }) => {
  useEffect(() => {
    window.location.replace(url);
  }, [url]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 text-sm text-slate-600 dark:text-slate-300">
      Mengalihkan…
    </div>
  );
};

export default ExternalRedirect;
