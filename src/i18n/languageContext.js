import { createContext } from "react";

// Nilai context: { lang, locale, setLang, t }. Diisi oleh LanguageProvider.
export const LanguageContext = createContext(null);
