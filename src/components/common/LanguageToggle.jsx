import useI18n from "../../i18n/useI18n";

const OPTIONS = [
  { value: "id", label: "ID", title: "Bahasa Indonesia" },
  { value: "en", label: "EN", title: "English" },
];

// Pemilih bahasa ID | EN. Tampilannya mengikuti ThemeToggle.
const LanguageToggle = () => {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t("Pilih bahasa")}
      className="flex items-center gap-1 rounded-full bg-slate-100 p-1 dark:bg-slate-800"
    >
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          title={t(opt.title)}
          aria-pressed={lang === opt.value}
          onClick={() => setLang(opt.value)}
          className={`h-7 min-w-[2.25rem] rounded-full px-2 text-xs font-bold transition-all ${
            lang === opt.value
              ? "bg-white text-slate-900 shadow dark:bg-slate-600 dark:text-white"
              : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};

export default LanguageToggle;
