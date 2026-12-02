import { CONTACT_INFO } from "./contactInfo";

// Domain resmi, dipakai untuk canonical, OG, dan JSON-LD.
export const SITE_URL = "https://kartini.sch.id";

// Metadata khusus beranda. Halaman lain tidak memakai nilai ini.
export const HOME_SEO = {
  title: "PKBM Kartini Jember | Pendidikan Kesetaraan Paket A, B, dan C",
  description:
    "PKBM Kartini Jember menyediakan layanan pendidikan kesetaraan Paket A, Paket B, dan Paket C. Temukan informasi program pendidikan, profil lembaga, dan pendaftaran peserta didik melalui website resmi PKBM Kartini.",
  ogTitle: "PKBM Kartini Jember – Pendidikan Kesetaraan",
  ogDescription:
    "Informasi resmi PKBM Kartini Jember mengenai program pendidikan kesetaraan, kegiatan pembelajaran, dan pendaftaran peserta didik.",
};

const HOME_URL = `${SITE_URL}/`;
const LOGO_URL = `${SITE_URL}/pwa-512x512.png`;

// Tag yang diatur hook useSeo. Selector mencari tag yang sudah ada di index.html.
export const HOME_META_TAGS = [
  {
    selector: 'meta[name="description"]',
    tag: "meta",
    attrs: { name: "description" },
    attr: "content",
    value: HOME_SEO.description,
  },
  {
    selector: 'link[rel="canonical"]',
    tag: "link",
    attrs: { rel: "canonical" },
    attr: "href",
    value: HOME_URL,
  },
  {
    selector: 'meta[property="og:title"]',
    tag: "meta",
    attrs: { property: "og:title" },
    attr: "content",
    value: HOME_SEO.ogTitle,
  },
  {
    selector: 'meta[property="og:description"]',
    tag: "meta",
    attrs: { property: "og:description" },
    attr: "content",
    value: HOME_SEO.ogDescription,
  },
  {
    selector: 'meta[property="og:url"]',
    tag: "meta",
    attrs: { property: "og:url" },
    attr: "content",
    value: HOME_URL,
  },
  {
    selector: 'meta[name="twitter:title"]',
    tag: "meta",
    attrs: { name: "twitter:title" },
    attr: "content",
    value: HOME_SEO.ogTitle,
  },
  {
    selector: 'meta[name="twitter:description"]',
    tag: "meta",
    attrs: { name: "twitter:description" },
    attr: "content",
    value: HOME_SEO.ogDescription,
  },
];

// Alamat diambil dari CONTACT_INFO supaya tetap sama dengan yang tampil di situs.
const { addressLines, socials } = CONTACT_INFO;
const lastLine = addressLines[addressLines.length - 1];
const postalCode = lastLine.match(/\d{5}/)?.[0];
const region = lastLine.replace(/\s*\d{5}$/, "");

export const HOME_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: CONTACT_INFO.name,
    url: HOME_URL,
    logo: {
      "@type": "ImageObject",
      url: LOGO_URL,
      width: 512,
      height: 512,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: addressLines.slice(0, 2).join(", "),
      addressLocality: addressLines[2],
      addressRegion: region,
      postalCode,
      addressCountry: "ID",
    },
    sameAs: socials.map((s) => s.url),
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: CONTACT_INFO.name,
    url: HOME_URL,
    inLanguage: "id-ID",
  },
];
