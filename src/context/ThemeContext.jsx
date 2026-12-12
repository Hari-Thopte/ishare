import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react'

export const themeStorageKey = 'ishare_theme_v1'
export const supportedThemes = Object.freeze(['light', 'dark'])

const defaultTheme = 'light'
const ThemeContext = createContext(
  /** @type {{ theme: string, setTheme: (next: string) => void, toggleTheme: () => void, supportedThemes: readonly string[] } | null} */ (
    null
  ),
)

function getSavedTheme() {
  if (typeof window === 'undefined') return defaultTheme
  const saved = /** @type {string} */ (window.localStorage.getItem(themeStorageKey))
  return supportedThemes.includes(saved) ? saved : defaultTheme
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getSavedTheme)

  const setTheme = useCallback((nextTheme) => {
    const safeTheme = supportedThemes.includes(nextTheme) ? nextTheme : defaultTheme
    setThemeState(safeTheme)
    window.localStorage.setItem(themeStorageKey, safeTheme)
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [setTheme, theme])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1511' : '#f7f8f2')
  }, [theme])

  const value = useMemo(() => ({ theme, setTheme, toggleTheme, supportedThemes }), [setTheme, theme, toggleTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside ThemeProvider')
  return context
}
