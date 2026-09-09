import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import en from '../locales/en.json'
import ru from '../locales/ru.json'
import tg from '../locales/tg.json'

// Lightweight, dependency-free i18n. See blueprint §5/§6 — same keys across
// every locale file, English is always the fallback so a missing translation
// never surfaces a raw key to the user.
const DICTS = { en, ru, tg }
export const LANGUAGES = [
  { code: 'en', labelKey: 'language.english' },
  { code: 'ru', labelKey: 'language.russian' },
  { code: 'tg', labelKey: 'language.tajik' },
]
const LANG_KEY = 'shafran-demo-lang'

function resolve(dict, key) {
  return key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dict)
}

function interpolate(str, vars) {
  if (!vars) return str
  return str.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{{${k}}}`))
}

const I18nContext = createContext(null)

// Module-level mirror of the current language, kept in sync by
// I18nProvider below. Lets plain (non-component, non-hook) code — the
// centralized API error handling in api/client.js and api/errors.js —
// translate backend errorCode values into the user's current language
// without every call site having to thread `t` through. React components
// should still use the `useTranslation()` hook/`t` below for everything
// else; this accessor exists specifically for that one cross-cutting case.
let currentLang = 'en'
export function translate(key, vars) {
  const value = resolve(DICTS[currentLang], key) ?? resolve(DICTS.en, key)
  if (value === undefined) return undefined
  return interpolate(value, vars)
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY)
      if (saved && DICTS[saved]) return saved
    } catch { /* ignore */ }
    return 'en'
  })

  useEffect(() => {
    try { localStorage.setItem(LANG_KEY, lang) } catch { /* storage unavailable */ }
    document.documentElement.lang = lang
    currentLang = lang
  }, [lang])

  function setLang(code) {
    if (DICTS[code]) setLangState(code)
  }

  function t(key, vars) {
    const value = resolve(DICTS[lang], key) ?? resolve(DICTS.en, key)
    if (value === undefined) return key
    return interpolate(value, vars)
  }

  const value = useMemo(() => ({ lang, setLang, t }), [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useTranslation() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useTranslation must be used within I18nProvider')
  return ctx
}
