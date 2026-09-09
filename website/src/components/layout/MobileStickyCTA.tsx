import React from 'react';
import { MessageSquare, Phone } from 'lucide-react';
import { CONTACT_DATA } from '../../data/contact';
import { TRANSLATIONS, Language } from '../../data/translations';

interface MobileStickyCTAProps {
  currentLang: Language;
  onOpenBooking: () => void;
}

export const MobileStickyCTA: React.FC<MobileStickyCTAProps> = ({ currentLang, onOpenBooking }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 sm:hidden bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-2.5 shadow-2xl flex items-center gap-2">
      <a
        href={`tel:${CONTACT_DATA.phones[0]}`}
        className="flex-1 flex items-center justify-center gap-1.5 bg-gray-100 active:bg-gray-200 text-shafran-dark font-bold text-xs py-2.5 px-3 rounded-lg border border-gray-300 transition"
      >
        <Phone className="w-4 h-4 text-shafran-purple" />
        <span>{t.buttons.callNow}</span>
      </a>

      <button
        onClick={onOpenBooking}
        className="flex-[2] flex items-center justify-center gap-2 bg-shafran-purple active:bg-shafran-purple-dark text-white font-bold text-xs py-2.5 px-3 rounded-lg shadow transition"
      >
        <MessageSquare className="w-4 h-4 text-green-300" />
        <span>{t.buttons.bookAppointment}</span>
      </button>
    </div>
  );
};
