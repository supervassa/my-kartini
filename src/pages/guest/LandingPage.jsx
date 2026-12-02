import Navbar from "../../components/guest/Navbar";
import Hero from "../../components/guest/Hero";
import QuickAccess from "../../components/guest/QuickAccess";
import InfoCards from "../../components/guest/InfoCards";
import RegistrationSteps from "../../components/guest/RegistrationSteps";
import FacilitiesSection from "../../components/guest/FacilitiesSection";
import NewsSection from "../../components/guest/NewsSection";
import FaqSection from "../../components/guest/FaqSection";
import ContactSection from "../../components/guest/ContactSection";
import Footer from "../../components/guest/Footer";
import { useSeo } from "../../utils/useSeo";
import { HOME_SEO, HOME_META_TAGS, HOME_JSON_LD } from "../../config/seo";

// Urutan section: kenali → akses cepat → program → cara daftar → fasilitas → kabar → tanya jawab → kontak.
const LandingPage = () => {
  useSeo({ title: HOME_SEO.title, tags: HOME_META_TAGS, jsonLd: HOME_JSON_LD });

  return (
    <div className="font-sans text-gray-800 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen flex flex-col transition-colors">
      <Navbar />
      <main className="flex-grow">
        <Hero />
        <QuickAccess />
        <InfoCards />
        <RegistrationSteps />
        <FacilitiesSection />
        <NewsSection />
        <FaqSection />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
};

export default LandingPage;
