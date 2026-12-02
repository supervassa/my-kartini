import { useContext } from "react";
import { LanguageContext } from "./languageContext";

// Pemakaian: const { t, lang, locale, setLang } = useI18n();
// t("Teks Indonesia", { nama: "..." }) mengembalikan teks sesuai bahasa aktif.
const useI18n = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useI18n harus dipakai di dalam LanguageProvider");
  }
  return ctx;
};

export default useI18n;
