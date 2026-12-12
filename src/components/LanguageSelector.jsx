import { Globe2 } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext.jsx'

export function LanguageSelector({ compact = false, dark = false, className = '' }) {
  const { language, setLanguage, supportedLanguages, t } = useLanguage()

  return (
    <label
      className={`language-selector ${compact ? 'language-selector--compact' : ''} ${dark ? 'language-selector--dark' : ''} ${className}`.trim()}
    >
      <Globe2 size={17} aria-hidden="true" />
      <span className={compact ? 'sr-only' : 'language-selector__label'}>{t('language.label')}</span>
      <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label={t('language.select')}>
        {supportedLanguages.map(({ code, nativeName }) => (
          <option key={code} value={code} data-no-translate>
            {nativeName}
          </option>
        ))}
      </select>
    </label>
  )
}
