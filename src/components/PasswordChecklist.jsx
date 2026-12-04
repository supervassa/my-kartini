import { ATURAN_PASSWORD } from "../utils/password.js";

// Daftar syarat password. Tiap aturan berubah hijau begitu sudah terpenuhi.
const PasswordChecklist = ({ password = "" }) => (
  <ul className="mt-2 space-y-1 text-xs" aria-label="Syarat password">
    {ATURAN_PASSWORD.map((aturan) => {
      const ok = aturan.cek(password);
      return (
        <li
          key={aturan.id}
          className={
            ok
              ? "text-green-600 dark:text-green-400"
              : "text-gray-500 dark:text-slate-400"
          }
        >
          <span aria-hidden="true" className="inline-block w-4">
            {ok ? "✓" : "○"}
          </span>
          {aturan.label}
        </li>
      );
    })}
  </ul>
);

export default PasswordChecklist;
