import { useEffect } from "react";

// Mengatur title, meta, canonical, dan JSON-LD saat halaman aktif.
// Saat komponen unmount, semua nilai dikembalikan ke kondisi semula,
// supaya halaman lain tidak mewarisi metadata halaman ini.

const findOrCreate = (selector, tag, attrs) => {
  const existing = document.head.querySelector(selector);
  if (existing) return { el: existing, created: false };

  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  document.head.appendChild(el);
  return { el, created: true };
};

export const useSeo = ({ title, tags = [], jsonLd = [] }) => {
  useEffect(() => {
    const undo = [];

    const prevTitle = document.title;
    document.title = title;
    undo.push(() => {
      document.title = prevTitle;
    });

    tags.forEach(({ selector, tag, attrs, attr, value }) => {
      const { el, created } = findOrCreate(selector, tag, attrs);
      const prev = el.getAttribute(attr);
      el.setAttribute(attr, value);
      undo.push(() => {
        if (created) el.remove();
        else if (prev === null) el.removeAttribute(attr);
        else el.setAttribute(attr, prev);
      });
    });

    const scripts = jsonLd.map((data) => {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.dataset.seo = "true";
      script.textContent = JSON.stringify(data);
      document.head.appendChild(script);
      return script;
    });
    undo.push(() => scripts.forEach((script) => script.remove()));

    return () => {
      undo.reverse().forEach((fn) => fn());
    };
  }, [title, tags, jsonLd]);
};

export default useSeo;
