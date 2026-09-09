import React from 'react';
import { MapPin, Phone, Mail, Clock, MessageSquare, Send, Facebook, Instagram, Youtube } from 'lucide-react';
import { CONTACT_DATA } from '../data/contact';
import { LocationMap } from '../components/ui/LocationMap';
import { TRANSLATIONS, Language } from '../data/translations';

interface ContactPageProps {
  currentLang: Language;
  onOpenBooking: () => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({ currentLang, onOpenBooking }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
      {/* Title */}
      <div className="border-b border-gray-200 pb-6">
        <div className="text-xs text-shafran-purple font-bold uppercase tracking-wider mb-1">
          Информация и суроға
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900">
          {t.nav.contacts}
        </h1>
        <p className="text-sm text-gray-600 mt-2">
          Свяжитесь с нами для записи на прием, получения информации об анализах и консультаций.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Contact Info Cards */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-lg border border-gray-100 space-y-6">
            <h2 className="text-xl font-bold text-gray-900 border-b border-gray-100 pb-3">
              {CONTACT_DATA.clinicName[currentLang]}
            </h2>

            <div className="space-y-4 text-sm text-gray-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-shafran-purple shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-gray-900">Адрес:</div>
                  <div>{CONTACT_DATA.address[currentLang]}</div>
                  <div className="text-xs text-gray-500">{CONTACT_DATA.city[currentLang]} ({CONTACT_DATA.landmark[currentLang]})</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-shafran-purple shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-gray-900">Телефоны регистратуры:</div>
                  <div className="space-y-1 mt-1">
                    {CONTACT_DATA.displayPhones.map((ph, idx) => (
                      <a key={idx} href={`tel:${CONTACT_DATA.phones[idx]}`} className="block font-semibold text-shafran-purple hover:underline">
                        {ph}
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-shafran-purple shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-gray-900">Режим работы:</div>
                  <div>{CONTACT_DATA.workingHours[currentLang]}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-shafran-purple shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-gray-900">Электронная почта:</div>
                  <a href={`mailto:${CONTACT_DATA.email}`} className="text-shafran-purple hover:underline font-semibold">
                    {CONTACT_DATA.email}
                  </a>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex flex-col gap-3">
              <button
                onClick={onOpenBooking}
                className="w-full flex items-center justify-center gap-2 bg-shafran-purple hover:bg-shafran-purple-dark text-white font-bold py-3 rounded-xl shadow transition"
              >
                <MessageSquare className="w-5 h-5 text-green-300" />
                <span>{t.buttons.bookAppointment}</span>
              </button>

              <a
                href={`https://wa.me/${CONTACT_DATA.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-xl shadow transition"
              >
                <MessageSquare className="w-5 h-5" />
                <span>Написать в WhatsApp ({CONTACT_DATA.whatsappDisplay})</span>
              </a>
            </div>
          </div>
        </div>

        {/* Map */}
        <div className="lg:col-span-7">
          <LocationMap currentLang={currentLang} height="h-[480px]" />
        </div>
      </div>
    </div>
  );
};
