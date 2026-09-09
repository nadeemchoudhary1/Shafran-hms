import React from 'react';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { TRANSLATIONS, Language } from '../data/translations';

interface NotFoundPageProps {
  currentLang: Language;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ currentLang }) => {
  const t = TRANSLATIONS[currentLang];

  return (
    <div className="max-w-md mx-auto text-center py-20 px-4 space-y-6">
      <div className="text-6xl font-black text-shafran-purple">404</div>
      <h1 className="text-2xl font-bold text-gray-900">Страница не найдена</h1>
      <p className="text-sm text-gray-600 leading-relaxed">
        Запрашиваемая страница не существует или была перемещена по новому адресу.
      </p>
      <div>
        <Link
          to={currentLang === 'en' ? '/en/' : currentLang === 'tj' ? '/tj/' : '/'}
          className="inline-flex items-center gap-2 bg-shafran-purple text-white text-sm font-bold px-6 py-3 rounded-xl shadow hover:bg-shafran-purple-dark transition"
        >
          <Home className="w-4 h-4" />
          <span>Вернуться на главную</span>
        </Link>
      </div>
    </div>
  );
};
