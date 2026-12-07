import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import LogoPKBM from "../../assets/logo.png";
import { useAuth } from "../../context/AuthContext";
import ThemeToggle from "../common/ThemeToggle";
import LanguageToggle from "../common/LanguageToggle";
import useI18n from "../../i18n/useI18n";

// Item dengan `children` tampil sebagai dropdown. `basePath` dipakai untuk menandai grup aktif.
const NAV_LINKS = [
  { to: "/", label: "Beranda" },
  {
    label: "Profil",
    basePath: "/profil",
    children: [
      { to: "/profil", label: "Sejarah Singkat" },
      { to: "/profil/visi-misi", label: "Visi & Misi" },
      { to: "/profil/pimpinan", label: "Pimpinan" },
      { to: "/profil/struktur", label: "Struktur Organisasi" },
      { to: "/profil/sdm", label: "Sumber Daya Manusia" },
      { to: "/profil/tenaga-pengajar", label: "Tenaga Pengajar" },
      { to: "/profil/filosofi-logo", label: "Filosofi Logo" },
    ],
  },
  {
    label: "Program",
    children: [
      { to: "/profil#kejar-paket-a", label: "Kejar Paket A (setara SD)" },
      { to: "/profil#kejar-paket-b", label: "Kejar Paket B (setara SMP)" },
      { to: "/profil#kejar-paket-c", label: "Kejar Paket C (setara SMA)" },
      { to: "/profil#pendidikan-keterampilan", label: "Pendidikan Keterampilan" },
    ],
  },
  { to: "/berita", label: "Berita" },
  { to: "/kontak", label: "Kontak" },
];

const DASHBOARD_PATH_BY_ROLE = {
  superadmin: "/superadmin/dashboard",
  admin: "/admin/dashboard",
  pengajar: "/pengajar/dashboard",
  wb: "/wb/dashboard",
  calon_wb: "/pendaftaran",
};

// Dropdown desktop: buka/tutup dengan klik, tutup saat klik di luar atau tekan Escape.
const NavDropdown = ({ item, active, isActive }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-1.5 ${
          active
            ? "text-red-600 dark:text-red-400 font-semibold"
            : "text-gray-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400"
        }`}
      >
        {t(item.label)}
        <FontAwesomeIcon
          icon={faChevronDown}
          className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-50 mt-3 w-60 rounded-xl bg-white py-2 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
        >
          {item.children.map((child) => (
            <Link
              key={child.to}
              to={child.to}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={`block px-4 py-2.5 text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 ${
                isActive(child.to, true)
                  ? "font-semibold text-red-600 dark:text-red-400"
                  : "text-slate-700 dark:text-slate-200"
              }`}
            >
              {t(child.label)}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const Navbar = () => {
  const { currentUser, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  // Grup dropdown di menu mobile dibuka/ditutup sendiri-sendiri (Profil, Program).
  // Grup Profil terbuka otomatis bila sedang berada di halaman profil.
  const [mobileGroupOpen, setMobileGroupOpen] = useState(() => ({
    Profil: location.pathname.startsWith("/profil"),
  }));

  // `exact` dipakai untuk sub-menu agar "/profil" tidak ikut aktif di "/profil/visi-misi".
  const isActive = (path, exact = false) =>
    path === "/" || exact
      ? location.pathname === path
      : location.pathname.startsWith(path);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/");
  };

  const dashboardPath = currentUser
    ? DASHBOARD_PATH_BY_ROLE[currentUser.role] || "/"
    : null;

  return (
    <header className="bg-white dark:bg-slate-900 shadow-sm sticky top-0 z-50 transition-colors">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center gap-3">
        <Link to="/" className="flex items-center space-x-2 min-w-0">
          <img
            src={LogoPKBM}
            alt={t("Logo PKBM KARTINI")}
            className="w-10 h-10 shrink-0 object-contain"
          />
          <span className="text-lg sm:text-xl font-bold text-gray-800 dark:text-white truncate">
            PKBM KARTINI
          </span>
        </Link>

        {/* Navigasi tautan — desktop */}
        <nav className="hidden md:flex items-center space-x-6 text-sm font-medium">
          {NAV_LINKS.map((link) =>
            link.children ? (
              <NavDropdown
                key={link.label}
                item={link}
                active={!!link.basePath && location.pathname.startsWith(link.basePath)}
                isActive={isActive}
              />
            ) : (
              <Link
                key={link.to}
                to={link.to}
                className={
                  isActive(link.to)
                    ? "text-red-600 dark:text-red-400 font-semibold"
                    : "text-gray-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400"
                }
              >
                {t(link.label)}
              </Link>
            ),
          )}
        </nav>

        {/* Aksi kanan — desktop */}
        <div className="hidden md:flex items-center space-x-3">
          <ThemeToggle />
          <LanguageToggle />
          {currentUser ? (
            <>
              <span className="hidden lg:inline text-sm text-gray-600 dark:text-slate-300 font-medium">
                {t("Halo, {nama}", {
                  nama:
                    currentUser.nama ||
                    currentUser.displayName ||
                    t("Pengguna"),
                })}
              </span>
              <Link
                to={dashboardPath}
                className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-slate-200 rounded hover:bg-gray-100 dark:hover:bg-slate-800"
              >
                {t("Dashboard")}
              </Link>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded hover:bg-red-700"
              >
                {t("Keluar")}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-slate-600 dark:text-slate-200 rounded hover:bg-gray-100 dark:hover:bg-slate-800"
              >
                {t("Masuk")}
              </Link>
              <Link
                to="/daftar"
                className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded hover:bg-red-700"
              >
                {t("Daftar")}
              </Link>
            </>
          )}
        </div>

        {/* Tombol hamburger — mobile */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? t("Tutup menu") : t("Buka menu")}
          aria-expanded={menuOpen}
          className="md:hidden shrink-0 grid h-10 w-10 place-items-center rounded-lg border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            {menuOpen ? (
              <>
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="6" y1="18" x2="18" y2="6" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Panel menu — mobile */}
      {menuOpen && (
        <div className="md:hidden border-t border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          <nav className="container mx-auto px-4 py-3 flex flex-col">
            {NAV_LINKS.map((link) =>
              link.children ? (
                <div key={link.label}>
                  <button
                    type="button"
                    onClick={() =>
                      setMobileGroupOpen((v) => ({
                        ...v,
                        [link.label]: !v[link.label],
                      }))
                    }
                    aria-expanded={!!mobileGroupOpen[link.label]}
                    className={`flex w-full items-center justify-between py-2.5 text-sm font-medium ${
                      link.basePath && location.pathname.startsWith(link.basePath)
                        ? "text-red-600 dark:text-red-400 font-semibold"
                        : "text-gray-700 dark:text-slate-300"
                    }`}
                  >
                    {t(link.label)}
                    <FontAwesomeIcon
                      icon={faChevronDown}
                      className={`h-3 w-3 transition-transform ${
                        mobileGroupOpen[link.label] ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {mobileGroupOpen[link.label] && (
                    <div className="mb-1 ml-3 flex flex-col border-l border-gray-200 pl-3 dark:border-slate-700">
                      {link.children.map((child) => (
                        <Link
                          key={child.to}
                          to={child.to}
                          onClick={() => setMenuOpen(false)}
                          className={`py-2 text-sm ${
                            isActive(child.to, true)
                              ? "font-semibold text-red-600 dark:text-red-400"
                              : "text-gray-600 dark:text-slate-400"
                          }`}
                        >
                          {t(child.label)}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMenuOpen(false)}
                  className={`py-2.5 text-sm font-medium ${
                    isActive(link.to)
                      ? "text-red-600 dark:text-red-400 font-semibold"
                      : "text-gray-700 dark:text-slate-300"
                  }`}
                >
                  {t(link.label)}
                </Link>
              ),
            )}

            <div className="my-2 border-t border-gray-100 dark:border-slate-800" />

            <div className="flex items-center justify-between py-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                {t("Tema")}
              </span>
              <ThemeToggle />
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                {t("Bahasa")}
              </span>
              <LanguageToggle />
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {currentUser ? (
                <>
                  <span className="text-sm text-gray-500 dark:text-slate-400">
                    {t("Halo, {nama}", {
                      nama:
                        currentUser.nama ||
                        currentUser.displayName ||
                        t("Pengguna"),
                    })}
                  </span>
                  <Link
                    to={dashboardPath}
                    onClick={() => setMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 text-sm font-semibold border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-slate-200 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800"
                  >
                    {t("Dashboard")}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full px-4 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    {t("Keluar")}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 text-sm font-semibold border border-gray-300 dark:border-slate-600 dark:text-slate-200 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800"
                  >
                    {t("Masuk")}
                  </Link>
                  <Link
                    to="/daftar"
                    onClick={() => setMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    {t("Daftar")}
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Navbar;
