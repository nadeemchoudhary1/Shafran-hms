import React from 'react';
import { Award, Clock, MessageSquare, Globe2 } from 'lucide-react';
import { Doctor } from '../../data/doctors';
import { TRANSLATIONS, Language } from '../../data/translations';

interface DoctorCardProps {
  doctor: Doctor;
  currentLang: Language;
  onBookDoctor: (doctorId: string) => void;
}

export const DoctorCard: React.FC<DoctorCardProps> = ({ doctor, currentLang, onBookDoctor }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="bg-white rounded-2xl shadow-sm hover:shadow-xl border border-gray-100 overflow-hidden transition-all duration-300 flex flex-col group">
      <div className="relative h-64 overflow-hidden bg-gray-100">
        <img
          src={doctor.image}
          alt={doctor.name[currentLang]}
          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {doctor.isVisitingDoctor && (
          <div className="absolute top-3 left-3 bg-shafran-purple text-white text-xs font-bold px-3 py-1 rounded-full shadow flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5" />
            <span>{doctor.country}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          <div className="text-xs font-bold text-shafran-purple uppercase tracking-wider mb-1">
            {doctor.specialty[currentLang]}
          </div>
          <h3 className="text-lg font-extrabold text-gray-900 leading-snug group-hover:text-shafran-purple transition">
            {doctor.name[currentLang]}
          </h3>

          {doctor.experienceYears && (
            <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-2">
              <Clock className="w-3.5 h-3.5 text-shafran-purple" />
              <span>Опыт работы: {doctor.experienceYears} лет</span>
            </div>
          )}

          <p className="text-xs text-gray-600 mt-3 line-clamp-3 leading-relaxed">
            {doctor.bio[currentLang]}
          </p>
        </div>

        <div>
          {doctor.qualifications[currentLang].length > 0 && (
            <div className="border-t border-gray-100 pt-3 mb-4 space-y-1">
              {doctor.qualifications[currentLang].slice(0, 2).map((q, idx) => (
                <div key={idx} className="flex items-start gap-1.5 text-[11px] text-gray-600">
                  <Award className="w-3.5 h-3.5 text-shafran-purple shrink-0 mt-0.5" />
                  <span>{q}</span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => onBookDoctor(doctor.id)}
            className="w-full flex items-center justify-center gap-2 bg-shafran-purple hover:bg-shafran-purple-dark text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow transition"
          >
            <MessageSquare className="w-4 h-4 text-green-300" />
            <span>{t.buttons.bookAppointment}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
