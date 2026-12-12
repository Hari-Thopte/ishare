// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { LanguageProvider } from './LanguageContext.jsx'
import { ThemeProvider, themeStorageKey } from './ThemeContext.jsx'

function renderThemeControl() {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <ThemeToggle />
      </LanguageProvider>
    </ThemeProvider>,
  )
}

describe('website theme preference', () => {
  afterEach(cleanup)

  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    document.documentElement.style.colorScheme = ''
  })

  it('starts in light mode and persists dark mode', () => {
    const firstRender = renderThemeControl()
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })

    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    fireEvent.click(toggle)
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey)).toBe('dark')

    firstRender.unmount()
    renderThemeControl()
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('falls back to light mode for an unsupported stored theme', () => {
    window.localStorage.setItem(themeStorageKey, 'sepia')
    renderThemeControl()
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })
})
