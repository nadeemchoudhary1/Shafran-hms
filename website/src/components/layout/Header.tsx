import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Phone, Clock, MapPin, Globe, Menu, X, MessageSquare } from 'lucide-react';
import { CONTACT_DATA } from '../../data/contact';
import { TRANSLATIONS, Language } from '../../data/translations';

interface HeaderProps {
  currentLang: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenBooking: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentLang, onLanguageChange, onOpenBooking }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const t = TRANSLATIONS[currentLang];

  const getLangPrefix = (lang: Language) => {
    if (lang === 'en') return '/en';
    if (lang === 'tj') return '/tj';
    return '';
  };

  const handleLangSelect = (lang: Language) => {
    onLanguageChange(lang);
    // Determine path for language
    const currentPath = location.pathname;
    let cleanPath = currentPath;
    if (cleanPath.startsWith('/en')) cleanPath = cleanPath.replace(/^\/en/, '');
    else if (cleanPath.startsWith('/tj')) cleanPath = cleanPath.replace(/^\/tj/, '');

    if (!cleanPath) cleanPath = '/';

    const targetPrefix = getLangPrefix(lang);
    const newPath = targetPrefix + (cleanPath === '/' ? '/' : cleanPath);
    navigate(newPath);
  };

  const prefix = getLangPrefix(currentLang);

  const navLinks = [
    { label: t.nav.home, path: prefix === '' ? '/' : prefix + '/' },
    { label: t.nav.about, path: currentLang === 'en' ? '/en/shafran-english/' : currentLang === 'tj' ? '/tj/dar-borai-mo/' : '/o-nas/' },
    { label: t.nav.services, path: currentLang === 'en' ? '/en/services/' : currentLang === 'tj' ? '/tj/hizmatrasoni/' : '/uslugi/' },
    { label: t.nav.doctors, path: currentLang === 'en' ? '/en/doctors/' : currentLang === 'tj' ? '/tj/duhturon/' : '/doktora/' },
    { label: t.nav.laboratory, path: currentLang === 'en' ? '/en/laboratory-tests/' : currentLang === 'tj' ? '/tj/tahlilho/' : '/analizy/' },
    { label: t.nav.diagnostics, path: currentLang === 'en' ? '/en/diagnostics/' : currentLang === 'tj' ? '/tj/tashhis/' : '/diagnostika/' },
    { label: t.nav.contacts, path: currentLang === 'en' ? '/en/contacts/' : currentLang === 'tj' ? '/tj/tamos/' : '/kontakty/' }
  ];

  return (
    <header className="sticky top-0 z-40 bg-white shadow-md border-b border-gray-100">
      {/* Top Bar */}
      <div className="bg-shafran-dark text-white text-xs py-2 px-4 border-b border-gray-700">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-4 text-gray-300">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-shafran-purple" />
              {CONTACT_DATA.address[currentLang]}, {CONTACT_DATA.city[currentLang]}
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-shafran-purple" />
              {CONTACT_DATA.workingHours[currentLang]}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <a href={`tel:${CONTACT_DATA.phones[0]}`} className="flex items-center gap-1.5 font-semibold hover:text-shafran-purple transition">
              <Phone className="w-3.5 h-3.5 text-shafran-purple" />
              {CONTACT_DATA.displayPhones[0]}
            </a>
            <a href={`https://wa.me/${CONTACT_DATA.whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-green-400 font-semibold hover:underline">
              <MessageSquare className="w-3.5 h-3.5" />
              WhatsApp: {CONTACT_DATA.whatsappDisplay}
            </a>

            {/* Language Switcher */}
            <div className="flex items-center gap-1 bg-gray-800 px-2 py-0.5 rounded border border-gray-700">
              <Globe className="w-3 h-3 text-gray-400" />
              <button
                onClick={() => handleLangSelect('ru')}
                className={`px-1.5 py-0.5 text-[11px] rounded transition ${currentLang === 'ru' ? 'bg-shafran-purple text-white font-bold' : 'text-gray-400 hover:text-white'}`}
              >
                RU
              </button>
              <span className="text-gray-600">|</span>
              <button
                onClick={() => handleLangSelect('en')}
                className={`px-1.5 py-0.5 text-[11px] rounded transition ${currentLang === 'en' ? 'bg-shafran-purple text-white font-bold' : 'text-gray-400 hover:text-white'}`}
              >
                EN
              </button>
              <span className="text-gray-600">|</span>
              <button
                onClick={() => handleLangSelect('tj')}
                className={`px-1.5 py-0.5 text-[11px] rounded transition ${currentLang === 'tj' ? 'bg-shafran-purple text-white font-bold' : 'text-gray-400 hover:text-white'}`}
              >
                TJ
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <Link to={prefix === '' ? '/' : prefix + '/'} className="flex items-center gap-3">
          <img
            src="/assets/brand/logo-shafran.png"
            alt="Shafran Medical Center"
            className="h-10 sm:h-12 w-auto object-contain"
          />
          <div className="hidden sm:block leading-tight border-l border-gray-200 pl-3">
            <div className="font-extrabold text-shafran-dark text-sm tracking-tight uppercase">
              {CONTACT_DATA.clinicName[currentLang]}
            </div>
            <div className="text-xs text-gray-500 font-medium">
              Душанбе, Таджикистан
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-6">
          {navLinks.map((link, idx) => {
            const isActive = location.pathname === link.path;
            return (
              <Link
                key={idx}
                to={link.path}
                className={`text-sm font-semibold transition hover:text-shafran-purple relative py-1 ${
                  isActive ? 'text-shafran-purple font-bold after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-0.5 after:bg-shafran-purple' : 'text-gray-700'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Action CTA */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenBooking}
            className="hidden sm:flex items-center gap-2 bg-shafran-purple hover:bg-shafran-purple-dark text-white text-sm font-bold px-4 py-2.5 rounded-lg shadow-md hover:shadow-lg transition-all transform active:scale-95"
          >
            <MessageSquare className="w-4 h-4 text-green-300" />
            <span>{t.buttons.bookAppointment}</span>
          </button>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden text-gray-700 hover:text-shafran-purple p-2 rounded-lg border border-gray-200"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-gray-100 shadow-xl px-4 pt-3 pb-6 animate-fadeIn">
          <div className="flex flex-col gap-2">
            {navLinks.map((link, idx) => (
              <Link
                key={idx}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className="text-base font-semibold text-gray-800 hover:text-shafran-purple py-2 px-3 rounded-md hover:bg-purple-50 transition"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-gray-100 mt-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenBooking();
                }}
                className="w-full flex items-center justify-center gap-2 bg-shafran-purple text-white font-bold py-3 rounded-lg shadow"
              >
                <MessageSquare className="w-5 h-5 text-green-300" />
                <span>{t.buttons.bookAppointment}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
