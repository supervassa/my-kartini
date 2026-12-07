import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChartPie,
  faHouse,
  faCalendarDays,
  faCamera,
  faClockRotateLeft,
  faBookOpen,
  faFileLines,
  faCreditCard,
  faUser,
  faChevronLeft,
  faChevronRight,
  faMagnifyingGlass,
  faRightFromBracket,
  faBell,
  faEllipsis,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../context/AuthContext";
import { useWBPhoto } from "../hooks/useWBPhoto";
import LogoPKBM from "../assets/logo.png";
import ThemeToggle from "../components/common/ThemeToggle";
import LengkapiProfilModal from "../components/wb/LengkapiProfilModal.jsx";
import NotificationBell from "../components/common/NotificationBell";
import { idMenu } from "../utils/tour";

// Avatar WB: foto kalau ada, kalau tidak inisial nama.
const WBAvatar = ({ photo, name, initials, className = "", initialsClassName = "" }) =>
  photo ? (
    <img
      src={photo}
      alt={name}
      className={`rounded-full object-cover ${className}`}
    />
  ) : (
    <div
      className={`rounded-full font-bold flex items-center justify-center ${initialsClassName}`}
    >
      {initials}
    </div>
  );

// Tab bawah mobile: Beranda, Jadwal, [Presensi di tengah], Tugas, Lainnya.
const TAB_KIRI = [
  { path: "/wb/dashboard", label: "Beranda", icon: faHouse },
  { path: "/wb/jadwal", label: "Jadwal", icon: faCalendarDays },
];
const TAB_KANAN = [{ path: "/wb/tugas", label: "Tugas", icon: faFileLines }];
const PATH_TAB = [
  "/wb/dashboard",
  "/wb/jadwal",
  "/wb/presensi",
  "/wb/tugas",
];
// Beranda dan Jadwal di mobile punya header sendiri (sapaan dan kalender).
const PATH_TANPA_APP_BAR = ["/wb/dashboard", "/wb/jadwal"];

const WBLayout = () => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleLogout = async () => {
    setSheetOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const navItems = [
    { path: "/wb/dashboard", label: "Dashboard", icon: faChartPie },
    { path: "/wb/jadwal", label: "Jadwal Pelajaran", icon: faCalendarDays },
    { path: "/wb/presensi", label: "Scan Presensi", icon: faCamera },
    {
      path: "/wb/riwayat-kehadiran",
      label: "Riwayat Kehadiran",
      icon: faClockRotateLeft,
    },
    { path: "/wb/informasi-studi", label: "Informasi Studi", icon: faBookOpen },
    { path: "/wb/tugas", label: "Tugas", icon: faFileLines },
    { path: "/wb/tagihan", label: "Tagihan", icon: faCreditCard },
    { path: "/wb/notifikasi", label: "Notifikasi", icon: faBell },
    { path: "/wb/profil", label: "Profil Saya", icon: faUser },
  ];

  const sheetItems = navItems.filter((i) => !PATH_TAB.includes(i.path));

  const isActive = (path) => location.pathname === path;
  const isSheetActive = sheetItems.some((i) => isActive(i.path));
  const showAppBar = !PATH_TANPA_APP_BAR.includes(location.pathname);
  const pageTitle =
    navItems.find((i) => isActive(i.path))?.label || "PKBM KARTINI";
  const displayName = currentUser?.nama || "Warga Belajar";
  const initials = displayName.trim().charAt(0).toUpperCase() || "W";
  const photo = useWBPhoto(currentUser?.uid);

  const renderNavItem = (item) => (
    <Link
      key={item.path}
      to={item.path}
      data-tour={idMenu(item.path)}
      title={collapsed ? item.label : undefined}
      className={`flex items-center ${collapsed ? "justify-center" : "space-x-3"} px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
        isActive(item.path)
          ? "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-semibold"
          : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100"
      }`}
    >
      <FontAwesomeIcon icon={item.icon} className="w-4 h-4 shrink-0" />
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );

  // Tab bawah dengan label: ikon saja sulit dipahami, jadi setiap tab diberi nama.
  const renderTab = (item) => {
    const active = isActive(item.path);
    return (
      <Link
        key={item.path}
        to={item.path}
        aria-current={active ? "page" : undefined}
        data-tour={idMenu(item.path)}
        className={`app-press flex flex-col items-center justify-center gap-1 h-full ${
          active ? "text-red-600 dark:text-red-400" : "text-slate-500 dark:text-slate-400"
        }`}
      >
        <FontAwesomeIcon icon={item.icon} className="w-5 h-5" />
        <span className={`text-[11px] leading-none ${active ? "font-bold" : "font-medium"}`}>
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex font-sans text-slate-800 dark:text-slate-100 transition-colors">
      {/* Sidebar Navigation — hanya desktop/tablet. Di mobile dipakai tab bawah. */}
      <aside
        className={`hidden md:flex flex-col justify-between md:static ${collapsed ? "md:w-20" : "md:w-64"} bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-200 ease-in-out`}
      >
        <div className="p-4 overflow-y-auto flex-1">
          {/* Header Logo */}
          <div
            className={`flex items-center mb-8 pb-4 border-b border-slate-100 dark:border-slate-800 ${collapsed ? "justify-center" : "justify-between"}`}
          >
            <div
              className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}
            >
              <img
                src={LogoPKBM}
                alt="Logo PKBM KARTINI"
                className="w-10 h-10 shrink-0 rounded-2xl object-contain bg-white ring-1 ring-slate-100 dark:ring-slate-700"
              />
              {!collapsed && (
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white leading-tight">
                    PKBM KARTINI
                  </h2>
                  <p className="text-xs text-slate-400">Portal Warga Belajar</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden md:flex w-7 h-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FontAwesomeIcon
                icon={collapsed ? faChevronRight : faChevronLeft}
                className="w-3 h-3"
              />
            </button>
          </div>

          <div>
            {!collapsed && (
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
                Menu Warga Belajar
              </p>
            )}
            <nav className="space-y-1">
              {navItems.map((item) => renderNavItem(item))}
            </nav>
          </div>
        </div>

        {/* Footer User Info & Logout */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <div
            className={`flex items-center gap-2 ${collapsed ? "justify-center" : "justify-between"}`}
          >
            {!collapsed && (
              <div className="flex items-center gap-2 min-w-0">
                <WBAvatar
                  photo={photo}
                  name={displayName}
                  initials={initials}
                  className="w-9 h-9 shrink-0"
                  initialsClassName="w-9 h-9 shrink-0 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm"
                />
                <div className="truncate">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {displayName}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {currentUser?.nomorInduk
                      ? `No. Induk ${currentUser.nomorInduk}`
                      : currentUser?.email}
                  </p>
                </div>
              </div>
            )}
            <button
              onClick={handleLogout}
              title="Keluar Sesi"
              className="p-2 rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-all shrink-0"
            >
              <FontAwesomeIcon icon={faRightFromBracket} className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Kolom Konten Utama */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* App bar mobile (halaman selain Beranda & Jadwal) */}
        {showAppBar && (
          <header className="md:hidden sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200/70 dark:border-slate-800 pt-[env(safe-area-inset-top)] transition-colors">
            <div className="h-14 px-4 flex items-center justify-between gap-3">
              <p className="text-base font-bold text-slate-900 dark:text-white truncate">
                {pageTitle}
              </p>
              <div className="flex items-center gap-1 shrink-0">
                <NotificationBell basePath="/wb" />
                <Link
                  to="/wb/profil"
                  aria-label="Profil Saya"
                  className="app-press rounded-full"
                >
                  <WBAvatar
                    photo={photo}
                    name={displayName}
                    initials={initials}
                    className="w-8 h-8"
                    initialsClassName="w-8 h-8 bg-red-600 text-white text-xs"
                  />
                </Link>
              </div>
            </div>
          </header>
        )}

        {/* Top Bar desktop */}
        <header className="hidden md:flex h-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 items-center justify-between gap-4 sticky top-0 z-20 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-xs text-slate-400 truncate">Selamat datang,</p>
              <p className="text-base font-bold text-slate-900 dark:text-white truncate">
                {displayName}
              </p>
            </div>
          </div>

          <div className="flex flex-1 max-w-md items-center gap-2 bg-slate-100 dark:bg-slate-800 rounded-full px-4 py-2.5">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="text-slate-400 w-4 h-4"
            />
            <input
              type="text"
              placeholder="Cari sesuatu"
              className="bg-transparent outline-none text-sm text-slate-600 dark:text-slate-200 placeholder:text-slate-400 w-full"
            />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <NotificationBell basePath="/wb" />
            <ThemeToggle />
            <span className="text-xs font-bold uppercase px-3 py-1.5 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400">
              Warga Belajar
            </span>
            <WBAvatar
              photo={photo}
              name={displayName}
              initials={initials}
              className="w-9 h-9"
              initialsClassName="w-9 h-9 bg-red-600 text-white text-sm"
            />
          </div>
        </header>

        {/* Konten Halaman. pb di mobile memberi ruang untuk tab bawah yang mengambang. */}
        <main className="flex-1 min-w-0 px-4 pt-4 pb-[calc(7rem_+_env(safe-area-inset-bottom))] sm:px-6 md:p-6 lg:p-8 overflow-x-hidden">
          <div key={location.pathname} className="wb-page-enter">
            <Outlet />
          </div>
        </main>
        <LengkapiProfilModal uid={currentUser?.uid} currentUser={currentUser} />
      </div>

      {/* Tab bar bawah mengambang (pill) — mobile saja */}
      <nav
        aria-label="Menu utama"
        className="md:hidden fixed inset-x-4 bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] z-30 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_12px_30px_-8px_rgba(15,23,42,0.28)] ring-1 ring-slate-200/70 dark:ring-slate-800 transition-colors"
      >
        <div className="grid grid-cols-5 h-[4.5rem] px-2">
          {TAB_KIRI.map(renderTab)}

          {/* Tombol utama: Scan Presensi (hitam, menonjol dari pill) */}
          <Link
            to="/wb/presensi"
            aria-label="Scan Presensi"
            aria-current={isActive("/wb/presensi") ? "page" : undefined}
            data-tour={idMenu("/wb/presensi")}
            className="app-press flex flex-col items-center justify-end h-full pb-1.5 gap-1"
          >
            <span
              className={`-mt-5 w-12 h-12 rounded-full flex items-center justify-center text-white shadow-lg shadow-slate-900/30 ring-4 ring-slate-50 dark:ring-slate-950 bg-slate-900 dark:bg-white dark:text-slate-900 ${
                isActive("/wb/presensi") ? "scale-105" : ""
              } transition-transform`}
            >
              <FontAwesomeIcon icon={faCamera} className="w-4 h-4" />
            </span>
            <span
              className={`text-[11px] leading-none ${
                isActive("/wb/presensi")
                  ? "font-bold text-red-600 dark:text-red-400"
                  : "font-medium text-slate-500 dark:text-slate-400"
              }`}
            >
              Presensi
            </span>
          </Link>

          {TAB_KANAN.map(renderTab)}

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Menu lainnya"
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            data-tour="nav-lainnya"
            className={`app-press flex flex-col items-center justify-center gap-1 h-full ${
              isSheetActive || sheetOpen
                ? "text-red-600 dark:text-red-400"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <FontAwesomeIcon icon={faEllipsis} className="w-5 h-5" />
            <span
              className={`text-[11px] leading-none ${isSheetActive ? "font-bold" : "font-medium"}`}
            >
              Lainnya
            </span>
          </button>
        </div>
      </nav>

      {/* Sheet "Lainnya" — mobile saja */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <div
            className="absolute inset-0 bg-slate-900/40 wb-fade-in"
            aria-hidden="true"
            onClick={() => setSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu lainnya"
            className="absolute inset-x-0 bottom-0 bg-white dark:bg-slate-900 rounded-t-3xl shadow-2xl px-5 pt-3 pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] wb-sheet-up"
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Menu Lainnya
              </p>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup menu"
                className="app-press w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300"
              >
                <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {sheetItems.map((item) => {
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setSheetOpen(false)}
                    className="app-press flex flex-col items-center gap-2 p-1.5 rounded-2xl text-center"
                  >
                    <span
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                        active
                          ? "bg-red-600 text-white"
                          : "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                      }`}
                    >
                      <FontAwesomeIcon icon={item.icon} className="w-5 h-5" />
                    </span>
                    <span
                      className={`text-[11px] leading-tight ${
                        active
                          ? "font-semibold text-red-600 dark:text-red-400"
                          : "font-medium text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <ThemeToggle />
              <button
                type="button"
                onClick={handleLogout}
                className="app-press flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-red-600 bg-red-50 dark:bg-red-500/10 dark:text-red-400"
              >
                <FontAwesomeIcon icon={faRightFromBracket} className="w-4 h-4" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WBLayout;
