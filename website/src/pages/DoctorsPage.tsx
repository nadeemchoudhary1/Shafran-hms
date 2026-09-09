import React, { useState } from 'react';
import { DOCTORS } from '../data/doctors';
import { DoctorCard } from '../components/ui/DoctorCard';
import { TRANSLATIONS, Language } from '../data/translations';

interface DoctorsPageProps {
  currentLang: Language;
  onOpenBooking: () => void;
  onSelectDoctor: (docId: string) => void;
}

export const DoctorsPage: React.FC<DoctorsPageProps> = ({ currentLang, onOpenBooking, onSelectDoctor }) => {
  const [filterVisiting, setFilterVisiting] = useState<boolean>(false);
  const t = TRANSLATIONS[currentLang];

  const filteredDoctors = DOCTORS.filter(doc => {
    if (filterVisiting) return doc.isVisitingDoctor === true;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-gray-200 pb-6">
        <div>
          <div className="text-xs text-shafran-purple font-bold uppercase tracking-wider mb-1">
            Квалифицированные врачи
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900">
            {t.nav.doctors}
          </h1>
          <p className="text-sm text-gray-600 mt-2">
            {t.home.doctorsSubheading}
          </p>
        </div>

        {/* Filter Toggle */}
        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setFilterVisiting(false)}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition ${!filterVisiting ? 'bg-shafran-purple text-white shadow' : 'text-gray-600 hover:text-gray-900'}`}
          >
            Все доктора ({DOCTORS.length})
          </button>
          <button
            onClick={() => setFilterVisiting(true)}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition ${filterVisiting ? 'bg-shafran-purple text-white shadow' : 'text-gray-600 hover:text-gray-900'}`}
          >
            Врачи из Индии
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredDoctors.map(doc => (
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
  );
};
