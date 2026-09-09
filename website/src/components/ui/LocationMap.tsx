import React from 'react';
import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { CONTACT_DATA } from '../../data/contact';
import { TRANSLATIONS, Language } from '../../data/translations';

interface LocationMapProps {
  currentLang: Language;
  height?: string;
}

export const LocationMap: React.FC<LocationMapProps> = ({ currentLang, height = 'h-[400px]' }) => {
  // Exact coordinates for Shafran Medical Center on Sheralizoda 2, Dushanbe
  const lat = 38.563065;
  const lng = 68.755490;

  // OpenStreetMap embed URL centered on Shafran Medical Center
  const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=68.745%2C38.555%2C68.765%2C38.571&layer=mapnik&marker=${lat}%2C${lng}`;

  const yandexMapsUrl = `https://yandex.com/maps/?pt=${lng},${lat}&z=16&l=map`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden flex flex-col">
      {/* Map Container */}
      <div className={`relative w-full ${height} bg-gray-100 overflow-hidden`}>
        <iframe
          title="Карта расположения Медицинского центра Шафран"
          src={mapEmbedUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />

        {/* Floating Location Overlay */}
        <div className="absolute top-4 left-4 right-4 sm:right-auto max-w-sm bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-gray-100 text-gray-900 space-y-2">
          <div className="flex items-center gap-2 text-shafran-purple font-extrabold text-xs uppercase tracking-wider">
            <MapPin className="w-4 h-4 text-shafran-purple shrink-0" />
            <span>{CONTACT_DATA.clinicName[currentLang]}</span>
          </div>

          <div className="text-sm font-bold text-gray-900 leading-tight">
            {CONTACT_DATA.address[currentLang]}, {CONTACT_DATA.city[currentLang]}
          </div>

          <div className="text-xs text-gray-500 font-medium">
            Ориентир: {CONTACT_DATA.landmark[currentLang]}
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="bg-gray-50 px-6 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2 text-gray-600 font-medium">
          <Navigation className="w-4 h-4 text-shafran-purple" />
          <span>Душанбе, ул. Шерализода №2</span>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={yandexMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-shafran-dark hover:bg-black text-white font-bold px-3.5 py-2 rounded-xl transition shadow-sm"
          >
            <span>Яндекс.Карты</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-shafran-purple hover:bg-shafran-purple-dark text-white font-bold px-3.5 py-2 rounded-xl transition shadow-sm"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
