import React from 'react';
import { Activity, HeartPulse, Bone, Baby, Stethoscope, Syringe, Heart, Scan, CheckCircle2, ChevronRight } from 'lucide-react';
import { MedicalService } from '../../data/services';
import { TRANSLATIONS, Language } from '../../data/translations';

interface ServiceCardProps {
  service: MedicalService;
  currentLang: Language;
  onBookService: (serviceId: string) => void;
}

const iconMap: Record<string, React.ElementType> = {
  Activity,
  HeartPulse,
  Bone,
  Baby,
  Stethoscope,
  Syringe,
  Heart,
  Scan
};

export const ServiceCard: React.FC<ServiceCardProps> = ({ service, currentLang, onBookService }) => {
  const IconComponent = iconMap[service.iconName] || Activity;
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl border border-gray-100 transition-all duration-300 flex flex-col justify-between group">
      <div>
        <div className="w-12 h-12 rounded-xl bg-purple-50 text-shafran-purple flex items-center justify-center mb-4 group-hover:bg-shafran-purple group-hover:text-white transition-colors duration-300 shadow-sm">
          <IconComponent className="w-6 h-6" />
        </div>

        <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-shafran-purple transition-colors">
          {service.title[currentLang]}
        </h3>

        <p className="text-xs text-gray-600 leading-relaxed mb-4">
          {service.shortDescription[currentLang]}
        </p>

        <div className="space-y-1.5 mb-6 border-t border-gray-100 pt-3">
          {service.features[currentLang].slice(0, 3).map((feat, idx) => (
            <div key={idx} className="flex items-center gap-2 text-xs text-gray-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-shafran-purple shrink-0" />
              <span className="truncate">{feat}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 flex items-center justify-between border-t border-gray-100 mt-auto">
        <button
          onClick={() => onBookService(service.id)}
          className="text-xs font-bold text-shafran-purple hover:text-shafran-purple-dark flex items-center gap-1 transition"
        >
          <span>{t.buttons.bookAppointment}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
