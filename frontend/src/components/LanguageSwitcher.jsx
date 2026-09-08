import React from 'react'
import { useTranslation, LANGUAGES } from '../i18n/I18nContext.jsx'

// Header language selector — see blueprint §5. Persists across navigation
// via I18nContext (localStorage-backed), no page reload required.
export default function LanguageSwitcher() {
  const { lang, setLang, t } = useTranslation()

  return (
    <select
      value={lang}
      onChange={e => setLang(e.target.value)}
      aria-label={t('language.selectLanguage')}
      className="text-xs sm:text-sm font-medium rounded-lg border border-borderc bg-surface px-2 py-2 sm:px-3 focus:border-brand outline-none"
    >
      {LANGUAGES.map(l => (
        <option key={l.code} value={l.code}>{t(l.labelKey)}</option>
      ))}
    </select>
  )
}
