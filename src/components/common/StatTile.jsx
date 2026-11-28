import React from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";

// Pola gelombang dekoratif di pojok kartu (meniru gaya kartu referensi).
const GELOMBANG = [
  "M1 14 C 6 4, 10 4, 14 12 S 22 22, 27 12 S 35 2, 40 12 S 50 22, 63 10",
  "M1 10 C 8 20, 12 20, 17 12 S 26 2, 31 12 S 40 22, 46 12 S 56 2, 63 14",
  "M1 12 C 5 2, 12 2, 16 12 S 26 22, 32 12 S 42 2, 48 12 S 58 20, 63 12",
  "M1 16 C 7 6, 12 6, 17 14 S 26 22, 33 12 S 44 4, 50 12 S 58 20, 63 8",
];

// Kartu angka ringkasan (gaya pastel). pola: indeks gelombang 0-3.
const StatTile = ({ to, label, value, bg, ink, pola = 0 }) => (
  <Link
    to={to}
    className={`app-press relative min-h-[122px] rounded-3xl p-4 flex flex-col justify-between text-slate-900 dark:text-white ${bg}`}
  >
    <svg
      viewBox="0 0 64 24"
      className={`absolute right-4 top-4 w-16 h-6 ${ink}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={GELOMBANG[pola % GELOMBANG.length]} />
    </svg>
    <p className="mt-auto text-3xl font-bold leading-none pb-2 break-words">
      {value}
    </p>
    <div className="flex items-end justify-between gap-2">
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
        {label}
      </p>
      <FontAwesomeIcon
        icon={faChevronRight}
        className="w-3 h-3 text-slate-500 dark:text-slate-300"
      />
    </div>
  </Link>
);

export default StatTile;
