import React from 'react';
import { LabCatalog } from '../components/ui/LabCatalog';
import { TRANSLATIONS, Language } from '../data/translations';

interface LaboratoryPageProps {
  currentLang: Language;
  onOpenBooking: () => void;
}

export const LaboratoryPage: React.FC<LaboratoryPageProps> = ({ currentLang, onOpenBooking }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
      {/* Title */}
      <div className="border-b border-gray-200 pb-6">
        <div className="text-xs text-shafran-purple font-bold uppercase tracking-wider mb-1">
          Лабораторный комплекс «Шафран»
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900">
          {t.nav.laboratory}
        </h1>
        <p className="text-sm text-gray-600 mt-2">
          Полный каталог высокоточных лабораторных исследований на автоматических анализаторах.
        </p>
      </div>

      <LabCatalog
        currentLang={currentLang}
        onBookTest={(testName) => {
          onOpenBooking();
        }}
      />
    </div>
  );
};
