import { MoonStar, Sun } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'

export function ThemeToggle({ compact = false, className = '' }) {
  const { t } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const action = t(dark ? 'theme.switchLight' : 'theme.switchDark')

  return (
    <button
      type="button"
      className={`theme-toggle ${compact ? 'theme-toggle--compact' : ''} ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={action}
      title={action}
      aria-pressed={dark}
    >
      {dark ? <Sun size={17} aria-hidden="true" /> : <MoonStar size={17} aria-hidden="true" />}
      {!compact && (
        <span className="theme-toggle__copy">
          <strong>{t(dark ? 'theme.dark' : 'theme.light')}</strong>
          <small>{t('theme.change')}</small>
        </span>
      )}
      {!compact && (
        <span className={`theme-toggle__track ${dark ? 'is-dark' : ''}`} aria-hidden="true">
          <i />
        </span>
      )}
    </button>
  )
}
