// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LanguageSelector } from '../components/LanguageSelector.jsx'
import { LanguageProvider, languageStorageKey, useLanguage } from './LanguageContext.jsx'

function LanguageProbe() {
  const { language, t } = useLanguage()
  return <output>{`${language}:${t('nav.home')}`}</output>
}

function renderLanguageControls() {
  return render(
    <LanguageProvider>
      <LanguageSelector />
      <LanguageProbe />
    </LanguageProvider>,
  )
}

describe('website language preferences', () => {
  afterEach(cleanup)

  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.lang = 'en'
  })

  it('defaults to English and offers all requested languages', () => {
    renderLanguageControls()

    const selector = screen.getByRole('combobox', { name: 'Choose website language' })
    expect(selector).toHaveValue('en')
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('value'))).toEqual(['en', 'hi', 'ta', 'mr', 'kn', 'ml'])
    expect(screen.getByText('en:Home')).toBeInTheDocument()
  })

  it('updates the interface language and restores the saved choice', () => {
    const firstRender = renderLanguageControls()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'hi' } })

    expect(screen.getByText('hi:होम')).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('lang', 'hi')
    expect(window.localStorage.getItem(languageStorageKey)).toBe('hi')

    firstRender.unmount()
    renderLanguageControls()
    expect(screen.getByRole('combobox', { name: 'वेबसाइट की भाषा चुनें' })).toHaveValue('hi')
  })

  it('falls back to English when an unsupported value was stored', () => {
    window.localStorage.setItem(languageStorageKey, 'unsupported')
    renderLanguageControls()
    expect(screen.getByRole('combobox')).toHaveValue('en')
    expect(screen.getByText('en:Home')).toBeInTheDocument()
  })
})
