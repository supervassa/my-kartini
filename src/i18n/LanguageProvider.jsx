import { useCallback, useEffect, useMemo, useState } from "react";
import { LanguageContext } from "./languageContext";
import { createT } from "./translate";

const STORAGE_KEY = "pkbm-lang";

// Default bahasa Indonesia. Pilihan pengunjung disimpan di browser (kalau diizinkan).
const readLang = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "id";
  } catch {
    return "id";
  }
};

const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(readLang);

  const setLang = useCallback((next) => {
    const value = next === "en" ? "en" : "id";
    setLangState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Penyimpanan diblokir: pilihan tetap berlaku untuk sesi ini saja.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      locale: lang === "en" ? "en-GB" : "id-ID",
      setLang,
      t: createT(lang),
    }),
    [lang, setLang],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
};

export default LanguageProvider;
