import React from 'react';
import { Award, Users } from 'lucide-react';
import { LocationMap } from '../components/ui/LocationMap';
import { TRANSLATIONS, Language } from '../data/translations';

interface AboutPageProps {
  currentLang: Language;
  onOpenBooking: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ currentLang, onOpenBooking }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
      {/* Breadcrumb & Title */}
      <div className="border-b border-gray-200 pb-6">
        <div className="text-xs text-shafran-purple font-bold uppercase tracking-wider mb-1">
          Медицинский центр «Шафран»
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900">
          {t.nav.about}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h2 className="text-2xl font-bold text-gray-900 leading-snug">
            Оказание высококлассной медицинской помощи в городе Душанбе
          </h2>

          <p className="text-sm text-gray-700 leading-relaxed">
            Медицинский центр «Шафран» — это современное амбулаторно-поликлиническое и хирургическое учреждение в Душанбе, Таджикистан (ул. Шерализода №2, рядом с мясным рынком «Ёвар»).
          </p>

          <p className="text-sm text-gray-700 leading-relaxed">
            В нашем центре ведут прием опытные доктора различных специальностей: Урология, Травматология и Ортопедия, Гинекология, Педиатрия, Кардиология, Невропатология, Общая и Пластическая хирургия.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="p-4 rounded-xl bg-purple-50 border border-purple-100 flex items-start gap-3">
              <Award className="w-6 h-6 text-shafran-purple shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-sm text-gray-900">Качественные стандарты</h3>
                <p className="text-xs text-gray-600 mt-0.5">Применение проверенных международных протоколов лечения.</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-purple-50 border border-purple-100 flex items-start gap-3">
              <Users className="w-6 h-6 text-shafran-purple shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-sm text-gray-900">Зарубежные врачи</h3>
                <p className="text-xs text-gray-600 mt-0.5">Регулярные консультации и операции с ведущими специалистами из Индии.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl overflow-hidden shadow-xl border-4 border-white">
            <img
              src="https://shafran.tj/wp-content/uploads/2020/10/shafran.jpg"
              alt="О клинике Шафран"
              className="w-full h-80 object-cover"
            />
          </div>
        </div>
      </div>

      <div className="pt-8 border-t border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Расположение клиники в Душанбе</h2>
        <LocationMap currentLang={currentLang} height="h-[380px]" />
      </div>
    </div>
  );
};
