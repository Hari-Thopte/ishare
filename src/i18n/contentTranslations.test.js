// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createLocalizationStores, isLocaleLoaded, loadLocale, localizeDocument, translateContent } from './contentTranslations.js'

describe('complete interface localization', () => {
  beforeAll(async () => {
    await Promise.all(['hi', 'ta', 'mr', 'kn', 'ml'].map(loadLocale))
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('marks locales as loaded after lazy loading', () => {
    expect(isLocaleLoaded('en')).toBe(true)
    expect(isLocaleLoaded('hi')).toBe(true)
    expect(isLocaleLoaded('ml')).toBe(true)
  })

  it('translates public, signed-in, lesson, and dynamic level copy', () => {
    expect(translateContent('See it. Sign it. Remember it.', 'hi')).toBe('देखें। संकेत करें। याद रखें।')
    expect(translateContent('YOUR LEARNING SPACE', 'ta')).toBe('உங்கள் கற்றல் இடம்')
    expect(translateContent('Everyday greetings', 'mr')).toBe('दैनंदिन अभिवादन')
    expect(translateContent('Level 51 of 100', 'kn')).toBe('100 ರಲ್ಲಿ ಹಂತ 51')
    expect(translateContent('Namaste, Hari.', 'ml')).toBe('നമസ്തേ, Hari.')
    expect(translateContent('Open palm beside the face · wave side to side', 'hi')).toBe('खुली हथेली चेहरे के पास रखें · दाएँ-बाएँ हिलाएँ')
    expect(translateContent('move both', 'ta')).toBe('இரு கைகளையும் நகர்த்தவும்')
  })

  it('localizes hard-coded text and accessible labels, then restores English', () => {
    document.body.innerHTML = '<main><h1>Learn at your pace.</h1><button aria-label="Stop camera">Start camera</button></main>'
    const stores = createLocalizationStores()
    const stopHindi = localizeDocument(document.body, 'hi', stores)

    expect(document.querySelector('h1')).toHaveTextContent('अपनी गति से सीखें।')
    expect(document.querySelector('button')).toHaveTextContent('कैमरा शुरू करें')
    expect(document.querySelector('button')).toHaveAttribute('aria-label', 'कैमरा बंद करें')

    stopHindi()
    const stopEnglish = localizeDocument(document.body, 'en', stores)
    expect(document.querySelector('h1')).toHaveTextContent('Learn at your pace.')
    expect(document.querySelector('button')).toHaveTextContent('Start camera')
    stopEnglish()
  })
})
