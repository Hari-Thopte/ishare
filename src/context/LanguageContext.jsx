import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createLocalizationStores, isLocaleLoaded, loadLocale, localizeDocument, translateContent } from '../i18n/contentTranslations.js'
import { defaultLanguage, supportedLanguages, translations } from '../i18n/translations.js'

export const languageStorageKey = 'ishare_language_v1'

const supportedCodes = new Set(supportedLanguages.map(({ code }) => code))
const LanguageContext = createContext(/** @type {import('../types.d.ts').LanguageContextValue | null} */ (null))

function getSavedLanguage() {
  if (typeof window === 'undefined') return defaultLanguage
  const saved = /** @type {string} */ (window.localStorage.getItem(languageStorageKey))
  return supportedCodes.has(saved) ? saved : defaultLanguage
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getSavedLanguage)
  const [localeRevision, setLocaleRevision] = useState(0)
  const localizationStores = useRef(createLocalizationStores())

  const setLanguage = useCallback((nextLanguage) => {
    const safeLanguage = supportedCodes.has(nextLanguage) ? nextLanguage : defaultLanguage
    setLanguageState(safeLanguage)
    window.localStorage.setItem(languageStorageKey, safeLanguage)
  }, [])

  const t = useCallback(
    (key, values = {}) => {
      const template = translations[language]?.[key] ?? translations[defaultLanguage]?.[key] ?? key
      return Object.entries(values).reduce((result, [name, value]) => result.replaceAll(`{${name}}`, String(value)), template)
    },
    [language],
  )

  useEffect(() => {
    document.documentElement.lang = language
    if (language === defaultLanguage || isLocaleLoaded(language)) return
    let active = true
    loadLocale(language).then(() => {
      if (active) setLocaleRevision((rev) => rev + 1)
    })
    return () => {
      active = false
    }
  }, [language])

  useLayoutEffect(
    () => localizeDocument(document.body, language, localizationStores.current),
    [language, localeRevision],
  )

  const tr = useCallback(
    (value) => {
      void localeRevision
      return translateContent(value, language)
    },
    [language, localeRevision],
  )
  const value = useMemo(() => ({ language, setLanguage, supportedLanguages, t, tr }), [language, setLanguage, t, tr])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider')
  return context
}

export function useContentTranslation() {
  const context = useContext(LanguageContext)
  const fallback = useCallback((value) => translateContent(value, defaultLanguage), [])
  return context?.tr ?? fallback
}
