import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, MessageSquare, Facebook, Instagram, Send, Youtube } from 'lucide-react';
import { CONTACT_DATA } from '../../data/contact';
import { TRANSLATIONS, Language } from '../../data/translations';

interface FooterProps {
  currentLang: Language;
  onOpenBooking: () => void;
}

export const Footer: React.FC<FooterProps> = ({ currentLang, onOpenBooking }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <footer className="bg-shafran-dark text-gray-300 pt-12 pb-8 border-t-4 border-shafran-purple">
      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
        {/* Col 1: Brand Info */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <img
              src="/assets/brand/logo-shafran.png"
              alt="Shafran Medical Center"
              className="h-10 w-auto object-contain bg-white p-1 rounded shadow"
            />
            <div className="text-white font-bold text-sm uppercase leading-tight">
              {CONTACT_DATA.clinicName[currentLang]}
            </div>
          </div>
          <p className="text-sm text-gray-400 leading-relaxed mb-6">
            {t.footer.aboutText}
          </p>
          <button
            onClick={onOpenBooking}
            className="inline-flex items-center gap-2 bg-shafran-purple hover:bg-shafran-purple-dark text-white text-xs font-bold px-4 py-2.5 rounded-md shadow transition"
          >
            <MessageSquare className="w-4 h-4 text-green-300" />
            <span>{t.buttons.bookAppointment}</span>
          </button>
        </div>

        {/* Col 2: Quick Links */}
        <div>
          <h3 className="text-white font-bold text-base mb-4 border-b border-gray-700 pb-2">
            {t.footer.quickLinks}
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to={currentLang === 'en' ? '/en/' : currentLang === 'tj' ? '/tj/' : '/'} className="hover:text-shafran-purple transition">
                {t.nav.home}
              </Link>
            </li>
            <li>
              <Link to={currentLang === 'en' ? '/en/shafran-english/' : currentLang === 'tj' ? '/tj/dar-borai-mo/' : '/o-nas/'} className="hover:text-shafran-purple transition">
                {t.nav.about}
              </Link>
            </li>
            <li>
              <Link to={currentLang === 'en' ? '/en/services/' : currentLang === 'tj' ? '/tj/hizmatrasoni/' : '/uslugi/'} className="hover:text-shafran-purple transition">
                {t.nav.services}
              </Link>
            </li>
            <li>
              <Link to={currentLang === 'en' ? '/en/doctors/' : currentLang === 'tj' ? '/tj/duhturon/' : '/doktora/'} className="hover:text-shafran-purple transition">
                {t.nav.doctors}
              </Link>
            </li>
            <li>
              <Link to={currentLang === 'en' ? '/en/laboratory-tests/' : currentLang === 'tj' ? '/tj/tahlilho/' : '/analizy/'} className="hover:text-shafran-purple transition">
                {t.nav.laboratory}
              </Link>
            </li>
            <li>
              <Link to={currentLang === 'en' ? '/en/contacts/' : currentLang === 'tj' ? '/tj/tamos/' : '/kontakty/'} className="hover:text-shafran-purple transition">
                {t.nav.contacts}
              </Link>
            </li>
          </ul>
        </div>

        {/* Col 3: Services */}
        <div>
          <h3 className="text-white font-bold text-base mb-4 border-b border-gray-700 pb-2">
            {t.footer.medicalServices}
          </h3>
          <ul className="space-y-2 text-sm text-gray-400">
            <li>• Урология и Андрология</li>
            <li>• Гинекология и Акушерство</li>
            <li>• Травматология и Ортопедия</li>
            <li>• Педиатрия и Неонатология</li>
            <li>• Оториноларингология (ЛОР)</li>
            <li>• Общая и Пластическая хирургия</li>
            <li>• Кардиология и УЗИ диагностика</li>
            <li>• Лабораторные анализы</li>
          </ul>
        </div>

        {/* Col 4: Contacts & Social */}
        <div>
          <h3 className="text-white font-bold text-base mb-4 border-b border-gray-700 pb-2">
            {t.footer.contactsTitle}
          </h3>
          <div className="space-y-3 text-sm text-gray-300">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-shafran-purple shrink-0 mt-1" />
              <span>{CONTACT_DATA.address[currentLang]}, {CONTACT_DATA.city[currentLang]} ({CONTACT_DATA.landmark[currentLang]})</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-shafran-purple shrink-0" />
              <div className="flex flex-col">
                <a href={`tel:${CONTACT_DATA.phones[0]}`} className="hover:text-white">{CONTACT_DATA.displayPhones[0]}</a>
                <a href={`tel:${CONTACT_DATA.phones[1]}`} className="hover:text-white">{CONTACT_DATA.displayPhones[1]}</a>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-shafran-purple shrink-0" />
              <span>{CONTACT_DATA.workingHours[currentLang]}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-shafran-purple shrink-0" />
              <a href={`mailto:${CONTACT_DATA.email}`} className="hover:text-white">{CONTACT_DATA.email}</a>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-800 flex items-center gap-3">
            <a href={CONTACT_DATA.socialLinks.facebook} target="_blank" rel="noreferrer" className="w-8 h-8 rounded bg-gray-800 hover:bg-shafran-purple flex items-center justify-center text-white transition" aria-label="Facebook">
              <Facebook className="w-4 h-4" />
            </a>
            <a href={CONTACT_DATA.socialLinks.instagram} target="_blank" rel="noreferrer" className="w-8 h-8 rounded bg-gray-800 hover:bg-shafran-purple flex items-center justify-center text-white transition" aria-label="Instagram">
              <Instagram className="w-4 h-4" />
            </a>
            <a href={CONTACT_DATA.socialLinks.telegram} target="_blank" rel="noreferrer" className="w-8 h-8 rounded bg-gray-800 hover:bg-shafran-purple flex items-center justify-center text-white transition" aria-label="Telegram">
              <Send className="w-4 h-4" />
            </a>
            <a href={`https://wa.me/${CONTACT_DATA.whatsappNumber}`} target="_blank" rel="noreferrer" className="w-8 h-8 rounded bg-gray-800 hover:bg-green-600 flex items-center justify-center text-white transition" aria-label="WhatsApp">
              <MessageSquare className="w-4 h-4" />
            </a>
            <a href={CONTACT_DATA.socialLinks.youtube} target="_blank" rel="noreferrer" className="w-8 h-8 rounded bg-gray-800 hover:bg-red-600 flex items-center justify-center text-white transition" aria-label="YouTube">
              <Youtube className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 pt-6 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
        <div>
          © {new Date().getFullYear()} {CONTACT_DATA.clinicName[currentLang]}. {t.footer.rights}
        </div>
        <div>
          Душанбе, ул. Шерализода №2 | Тел: +992 37 250 0101
        </div>
      </div>
    </footer>
  );
};
