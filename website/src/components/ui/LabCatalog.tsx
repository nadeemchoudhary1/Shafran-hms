import React, { useState } from 'react';
import { Search, Filter, Clock, Droplet, Tag, MessageSquare, Check } from 'lucide-react';
import { LAB_CATEGORIES, LAB_TESTS, LabTestItem } from '../../data/laboratory';
import { TRANSLATIONS, Language } from '../../data/translations';

interface LabCatalogProps {
  currentLang: Language;
  onBookTest: (testName: string) => void;
}

export const LabCatalog: React.FC<LabCatalogProps> = ({ currentLang, onBookTest }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const t = TRANSLATIONS[currentLang].lab;
  const btnT = TRANSLATIONS[currentLang].buttons;

  const filteredTests = LAB_TESTS.filter(test => {
    const matchesCat = selectedCategory === 'all' || test.categoryId === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const testName = test.name[currentLang].toLowerCase();
    const testCode = test.code.toLowerCase();
    const matchesSearch = !q || testName.includes(q) || testCode.includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6 md:p-8">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">
            {TRANSLATIONS[currentLang].home.labHeading}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {TRANSLATIONS[currentLang].home.labSubheading}
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[280px] md:min-w-[360px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-shafran-purple focus:border-transparent outline-none bg-gray-50/50 shadow-inner"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 scrollbar-none border-b border-gray-100">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap transition-all ${
            selectedCategory === 'all'
              ? 'bg-shafran-purple text-white shadow-md'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          {t.allCategories} ({LAB_TESTS.length})
        </button>

        {LAB_CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap transition-all ${
              selectedCategory === cat.id
                ? 'bg-shafran-purple text-white shadow-md'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {cat.name[currentLang]}
          </button>
        ))}
      </div>

      {/* Test List Table / Cards */}
      {filteredTests.length === 0 ? (
        <div className="text-center py-12 text-gray-500 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
          <p className="text-base font-semibold">По вашему запросу анализы не найдены</p>
          <p className="text-xs mt-1">Попробуйте изменить поисковый запрос или выбранную категорию</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredTests.map(test => (
            <div
              key={test.id}
              className="p-4 rounded-2xl border border-gray-100 hover:border-shafran-purple/30 bg-white hover:bg-purple-50/30 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                    {test.code}
                  </span>
                  <h4 className="text-sm font-bold text-gray-900 leading-snug">
                    {test.name[currentLang]}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 pt-1">
                  <span className="flex items-center gap-1">
                    <Droplet className="w-3.5 h-3.5 text-red-500" />
                    {test.sampleType[currentLang]}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-shafran-purple" />
                    {test.turnaroundTime[currentLang]}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100">
                <div className="text-right">
                  <div className="text-xs text-gray-400 font-medium">{t.price}</div>
                  <div className="text-lg font-black text-shafran-purple">
                    {test.priceTJS} TJS
                  </div>
                </div>

                <button
                  onClick={() => onBookTest(test.name[currentLang])}
                  className="flex items-center gap-1.5 bg-shafran-purple hover:bg-shafran-purple-dark text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition active:scale-95"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-green-300" />
                  <span>{t.bookTest}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
