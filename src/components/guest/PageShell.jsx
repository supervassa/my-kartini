import { Fragment } from "react";
import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import useI18n from "../../i18n/useI18n";

// Kerangka halaman guest: navbar, breadcrumb, judul navy, konten, dan footer.
// parent (opsional) menambah satu tingkat di breadcrumb: Beranda / parent / title.
// belowHeader (opsional) dipakai untuk tab atau filter tepat di bawah judul.
const PageShell = ({ title, desc, eyebrow, parent, belowHeader, children }) => {
  const { t } = useI18n();

  return (
    <div className="font-sans text-gray-800 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen flex flex-col transition-colors">
      <Navbar />

      <div className="border-b border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <nav aria-label={t("Breadcrumb")} className="container mx-auto px-4 py-3 text-sm">
          <ol className="flex flex-wrap items-center gap-2 text-gray-500 dark:text-slate-400">
            <li>
              <Link
                to="/"
                className="font-semibold text-[#0b1f3d] hover:underline dark:text-slate-200"
              >
                {t("Beranda")}
              </Link>
            </li>
            {parent && (
              <Fragment>
                <li aria-hidden="true">/</li>
                <li>
                  <Link
                    to={parent.to}
                    className="font-semibold text-[#0b1f3d] hover:underline dark:text-slate-200"
                  >
                    {parent.label}
                  </Link>
                </li>
              </Fragment>
            )}
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="truncate">
              {title}
            </li>
          </ol>
        </nav>
      </div>

      <header className="relative overflow-hidden bg-[#0b1f3d] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]"
        />
        <div className="container relative mx-auto px-4 py-12 md:py-16">
          {eyebrow && (
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-red-400">
              {eyebrow}
            </p>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
            {title}
          </h1>
          {desc && <p className="mt-3 max-w-2xl text-slate-300">{desc}</p>}
        </div>
      </header>

      {belowHeader}

      <main className="container mx-auto flex-grow px-4 py-12 md:py-16">
        {children}
      </main>

      <Footer />
    </div>
  );
};

export default PageShell;
