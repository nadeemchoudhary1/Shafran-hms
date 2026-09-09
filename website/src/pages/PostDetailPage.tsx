import React from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { Calendar, MessageSquare, ArrowLeft, Share2, ChevronRight } from 'lucide-react';
import postsRegistry from '../data/posts_registry.json';
import { TRANSLATIONS, Language } from '../data/translations';
import { NotFoundPage } from './NotFoundPage';

interface PostDetailPageProps {
  currentLang: Language;
  onOpenBooking: () => void;
}

export const PostDetailPage: React.FC<PostDetailPageProps> = ({ currentLang, onOpenBooking }) => {
  const location = useLocation();
  const params = useParams();
  const path = location.pathname;

  // Search by exact relativePath or slug
  const post = postsRegistry.find(item => {
    let itemPath = item.relativePath;
    if (!itemPath.endsWith('/')) itemPath += '/';
    let currentPath = path;
    if (!currentPath.endsWith('/')) currentPath += '/';

    if (itemPath === currentPath) return true;
    if (params.slug && item.slug === params.slug) return true;
    return false;
  });

  if (!post) {
    return <NotFoundPage currentLang={currentLang} />;
  }

  const t = TRANSLATIONS[currentLang];

  // Clean elementor / inline inline styling artifacts for modern clean presentation
  const cleanContentHtml = post.content
    .replace(/font-family:[^;"']+/gi, '')
    .replace(/width:\s*\d+px/gi, 'max-width: 100%');

  return (
    <article className="max-w-5xl mx-auto px-4 py-10 space-y-8 animate-fadeIn">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs text-gray-500 border-b border-gray-100 pb-4 overflow-x-auto">
        <Link to={currentLang === 'en' ? '/en/' : currentLang === 'tj' ? '/tj/' : '/'} className="hover:text-shafran-purple transition">
          {t.nav.home}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        <span className="font-semibold text-shafran-purple truncate max-w-xs">{post.title}</span>
      </nav>

      {/* Article Header */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="bg-purple-100 text-shafran-purple font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
            {post.type === 'page' ? 'Страница' : 'Публикация / Новость'}
          </span>
          <div className="flex items-center gap-1.5 text-gray-500">
            <Calendar className="w-4 h-4 text-shafran-purple" />
            <span>{post.date}</span>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 leading-tight">
          {post.title}
        </h1>
      </header>

      {/* Sample Image Header if available */}
      {post.sampleImages.length > 0 && (
        <div className="rounded-3xl overflow-hidden shadow-lg border border-gray-100 max-h-[450px]">
          <img
            src={post.sampleImages[0]}
            alt={post.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Article HTML Body */}
      <div className="bg-white p-6 sm:p-10 rounded-3xl shadow-sm border border-gray-100 space-y-6 text-gray-800 leading-relaxed text-sm sm:text-base prose prose-purple max-w-none">
        <div dangerouslySetInnerHTML={{ __html: cleanContentHtml }} />
      </div>

      {/* CTA Box */}
      <div className="bg-gradient-to-r from-shafran-dark via-purple-950 to-shafran-purple text-white p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="text-xl font-bold">Нужна консультация врача клиники «Шафран»?</h3>
          <p className="text-xs text-purple-200">Запишитесь на прием за 1 минуту через официальный WhatsApp</p>
        </div>

        <button
          onClick={onOpenBooking}
          className="bg-white hover:bg-purple-50 text-shafran-purple font-extrabold text-sm px-6 py-3.5 rounded-xl shadow-lg transition transform active:scale-95 shrink-0 flex items-center gap-2"
        >
          <MessageSquare className="w-5 h-5 text-green-600" />
          <span>{t.buttons.bookAppointment}</span>
        </button>
      </div>
    </article>
  );
};
