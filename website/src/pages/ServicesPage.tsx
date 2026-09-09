import React from 'react';
import { SERVICES } from '../data/services';
import { ServiceCard } from '../components/ui/ServiceCard';
import { TRANSLATIONS, Language } from '../data/translations';

interface ServicesPageProps {
  currentLang: Language;
  onOpenBooking: () => void;
  onSelectService: (serviceId: string) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({ currentLang, onOpenBooking, onSelectService }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
      {/* Title */}
      <div className="border-b border-gray-200 pb-6">
        <div className="text-xs text-shafran-purple font-bold uppercase tracking-wider mb-1">
          Медицинский центр «Шафран»
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900">
          {t.nav.services}
        </h1>
        <p className="text-sm text-gray-600 mt-2">
          {t.home.servicesSubheading}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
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
    </div>
  );
};
