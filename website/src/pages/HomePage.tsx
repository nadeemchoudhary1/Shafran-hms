import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, MessageSquare, ShieldCheck, UserCheck, Award, MapPin, Clock, ChevronRight, Activity, FlaskConical, Stethoscope } from 'lucide-react';
import { DOCTORS } from '../data/doctors';
import { SERVICES } from '../data/services';
import { CONTACT_DATA } from '../data/contact';
import { DoctorCard } from '../components/ui/DoctorCard';
import { ServiceCard } from '../components/ui/ServiceCard';
import { LabCatalog } from '../components/ui/LabCatalog';
import { TRANSLATIONS, Language } from '../data/translations';

interface HomePageProps {
  currentLang: Language;
  onOpenBooking: () => void;
  onSelectDoctor: (docId: string) => void;
  onSelectService: (serviceId: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  currentLang,
  onOpenBooking,
  onSelectDoctor,
  onSelectService
}) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="space-y-16 pb-12">
      {/* Hero Banner Section */}
      <section className="relative bg-gradient-to-r from-gray-900 via-shafran-dark to-purple-950 text-white py-16 md:py-24 overflow-hidden border-b border-shafran-purple/30">
        <div className="absolute inset-0 bg-[url('https://shafran.tj/wp-content/uploads/2020/10/shafran.jpg')] bg-cover bg-center opacity-25 mix-blend-overlay"></div>
        <div className="relative max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 bg-shafran-purple/80 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-sm backdrop-blur-md uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-green-300" />
              <span>Лицензированный медицинский центр</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black leading-tight tracking-tight text-white">
              {t.home.heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-2xl font-normal">
              {t.home.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onOpenBooking}
                className="flex items-center gap-2 bg-shafran-purple hover:bg-shafran-purple-dark text-white font-extrabold text-sm px-6 py-3.5 rounded-xl shadow-lg hover:shadow-xl transition transform active:scale-95"
              >
                <MessageSquare className="w-5 h-5 text-green-300" />
                <span>{t.buttons.bookAppointment}</span>
              </button>

              <a
                href={`tel:${CONTACT_DATA.phones[0]}`}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-bold text-sm px-6 py-3.5 rounded-xl border border-white/20 backdrop-blur-sm transition"
              >
                <Phone className="w-5 h-5 text-shafran-purple" />
                <span>{CONTACT_DATA.displayPhones[0]}</span>
              </a>
            </div>

            {/* Badges */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs">
              <div>
                <div className="text-2xl font-black text-shafran-purple">15+</div>
                <div className="text-gray-400 font-medium">Лет успешной работы</div>
              </div>
              <div>
                <div className="text-2xl font-black text-shafran-purple">50+</div>
                <div className="text-gray-400 font-medium">Врачей выш. категории</div>
              </div>
              <div>
                <div className="text-2xl font-black text-shafran-purple">200+</div>
                <div className="text-gray-400 font-medium">Видов лабораторных анализов</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 hidden lg:block">
            <div className="relative mx-auto rounded-3xl overflow-hidden shadow-2xl border-4 border-white/20 group">
              <img
                src="https://shafran.tj/wp-content/uploads/2020/10/shafran.jpg"
                alt="Медицинский центр Шафран"
                className="w-full h-80 object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-6">
                <div className="text-white">
                  <div className="font-bold text-base">{CONTACT_DATA.clinicName[currentLang]}</div>
                  <div className="text-xs text-gray-300">{CONTACT_DATA.address[currentLang]}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-2">
          <div className="text-xs font-extrabold text-shafran-purple uppercase tracking-wider">
            Клиника Шафран
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">
            {t.home.servicesHeading}
          </h2>
          <p className="text-sm text-gray-600">
            {t.home.servicesSubheading}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {SERVICES.map(service => (
            <ServiceCard
              key={service.id}
              service={service}
              currentLang={currentLang}
              onBookService={(id) => {
                onSelectService(id);
                onOpenBooking();
              }}
            />
          ))}
        </div>
      </section>

      {/* Doctor Directory Section */}
      <section className="bg-gradient-to-b from-purple-50/50 to-white py-16 border-y border-purple-100/50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <div className="text-xs font-extrabold text-shafran-purple uppercase tracking-wider">
                Квалифицированная помощь
              </div>
              <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight mt-1">
                {t.home.doctorsHeading}
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                {t.home.doctorsSubheading}
              </p>
            </div>

            <Link
              to={currentLang === 'en' ? '/en/doctors/' : currentLang === 'tj' ? '/tj/duhturon/' : '/doktora/'}
              className="inline-flex items-center gap-1 text-sm font-bold text-shafran-purple hover:text-shafran-purple-dark transition"
            >
              <span>{t.buttons.viewAllDoctors}</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {DOCTORS.map(doc => (
              <DoctorCard
                key={doc.id}
                doctor={doc}
                currentLang={currentLang}
                onBookDoctor={(id) => {
                  onSelectDoctor(id);
                  onOpenBooking();
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Laboratory Section */}
      <section className="max-w-7xl mx-auto px-4">
        <LabCatalog
          currentLang={currentLang}
          onBookTest={(testName) => {
            onOpenBooking();
          }}
        />
      </section>

      {/* About & Location Section */}
      <section className="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="text-xs font-extrabold text-shafran-purple uppercase tracking-wider">
            О нашей клинике
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">
            {t.home.aboutHeading}
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Веб-страница Медицинского центра «Шафран», расположенного в города Душанбе – столице Таджикистана по адресу: ул. Шерализода, №2, рядом с мясным рынком «Ёвар».
          </p>
          <p className="text-sm text-gray-600 leading-relaxed">
            У нас работают доктора различных специальностей: Урология, Травматология и Ортопедия, Гинекология, Терапия, Педиатрия, Кардиология, Невропатология, Общая и Пластическая хирургия.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-shafran-purple flex items-center justify-center font-bold text-sm">✓</div>
              <span className="text-sm font-semibold text-gray-800">Современное диагностическое оборудование УЗИ и ЭКГ</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-shafran-purple flex items-center justify-center font-bold text-sm">✓</div>
              <span className="text-sm font-semibold text-gray-800">Международное сотрудничество с профессорами из Индии</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-shafran-purple flex items-center justify-center font-bold text-sm">✓</div>
              <span className="text-sm font-semibold text-gray-800">Собственный лабораторный комплекс для быстрого получения анализов</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-shafran-dark text-white p-8 rounded-3xl shadow-xl space-y-6">
            <h3 className="text-xl font-bold border-b border-gray-700 pb-3">
              {t.home.contactHeading}
            </h3>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-shafran-purple shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">{CONTACT_DATA.address[currentLang]}</div>
                  <div className="text-xs text-gray-400">{CONTACT_DATA.city[currentLang]} ({CONTACT_DATA.landmark[currentLang]})</div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-shafran-purple shrink-0" />
                <div>
                  <div className="font-bold">{CONTACT_DATA.displayPhones[0]}</div>
                  <div className="text-xs text-gray-400">{CONTACT_DATA.displayPhones[1]}</div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-shafran-purple shrink-0" />
                <div>
                  <div className="font-bold">{CONTACT_DATA.workingHours[currentLang]}</div>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <button
                onClick={onOpenBooking}
                className="w-full flex items-center justify-center gap-2 bg-shafran-purple hover:bg-shafran-purple-dark text-white font-bold py-3 rounded-xl shadow transition"
              >
                <MessageSquare className="w-5 h-5 text-green-300" />
                <span>{t.buttons.bookAppointment}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
