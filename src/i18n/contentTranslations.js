import { defaultLanguage, translations } from './translations.js'

const languages = ['hi', 'ta', 'mr', 'kn', 'ml']

const exactCatalogs = Object.fromEntries(languages.map((language) => [language, new Map()]))
/** @type {Record<string, Array<{ regex: RegExp, render: (values: string[]) => string }>>} */
const compiledTemplates = Object.fromEntries(languages.map((language) => [language, []]))
const loadedLocales = new Set([defaultLanguage])
/** @type {Map<string, Promise<void>>} */
const pendingLoads = new Map()

for (const language of languages) {
  const english = translations[defaultLanguage]
  const localized = translations[language]
  for (const [key, phrase] of Object.entries(english)) {
    if (localized[key] && phrase !== localized[key]) exactCatalogs[language].set(phrase, localized[key])
  }
}

async function importLocaleData(language) {
  switch (language) {
    case 'hi':
      return (await import('./locales/hi.json', { with: { type: 'json' } })).default
    case 'ta':
      return (await import('./locales/ta.json', { with: { type: 'json' } })).default
    case 'mr':
      return (await import('./locales/mr.json', { with: { type: 'json' } })).default
    case 'kn':
      return (await import('./locales/kn.json', { with: { type: 'json' } })).default
    case 'ml':
      return (await import('./locales/ml.json', { with: { type: 'json' } })).default
    default:
      return null
  }
}

export function isLocaleLoaded(language) {
  return loadedLocales.has(language)
}

export async function loadLocale(language) {
  if (!language || loadedLocales.has(language)) return
  if (pendingLoads.has(language)) return pendingLoads.get(language)

  const task = importLocaleData(language)
    .then((data) => {
      if (!data) return
      const exactMap = exactCatalogs[language]
      if (exactMap && data.exact) {
        for (const [source, target] of Object.entries(data.exact)) {
          exactMap.set(source, target)
        }
      }
      if (Array.isArray(data.templates)) {
        compiledTemplates[language] = data.templates.map(([source, target]) => compileTemplate(source, target))
      }
      loadedLocales.add(language)
    })
    .finally(() => {
      pendingLoads.delete(language)
    })

  pendingLoads.set(language, task)
  return task
}

export function translateContent(value, language) {
  if (language === defaultLanguage || typeof value !== 'string' || !value.trim()) return value
  const leading = value.match(/^\s*/)?.[0] || ''
  const trailing = value.match(/\s*$/)?.[0] || ''
  const phrase = value.trim()
  const exact = exactCatalogs[language]?.get(phrase)
  if (exact) return `${leading}${exact}${trailing}`

  for (const template of compiledTemplates[language] || []) {
    const match = template.regex.exec(phrase)
    if (!match) continue
    const result = template.render(match.slice(1).map((part) => translateContent(part, language).trim()))
    return `${leading}${result}${trailing}`
  }

  return value
}

export function localizeDocument(root, language, stores = createLocalizationStores()) {
  if (!root) return () => {}
  let applying = false

  const applyNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement
      if (!parent || parent.closest('[data-no-translate]') || ['SCRIPT', 'STYLE'].includes(parent.tagName)) return
      const last = stores.lastText.get(node)
      if (!stores.originalText.has(node) || (last !== undefined && node.data !== last)) stores.originalText.set(node, node.data)
      const original = stores.originalText.get(node)
      const localized = translateContent(original, language)
      stores.lastText.set(node, localized)
      if (node.data !== localized) node.data = localized
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.closest('[data-no-translate]')) return
    for (const attribute of ['aria-label', 'title', 'placeholder', 'alt']) {
      if (!node.hasAttribute(attribute)) continue
      const key = `${attribute}`
      const originals = stores.originalAttributes.get(node) || new Map()
      const lasts = stores.lastAttributes.get(node) || new Map()
      const current = node.getAttribute(attribute)
      if (!originals.has(key) || (lasts.has(key) && current !== lasts.get(key))) originals.set(key, current)
      const localized = translateContent(originals.get(key), language)
      lasts.set(key, localized)
      stores.originalAttributes.set(node, originals)
      stores.lastAttributes.set(node, lasts)
      if (current !== localized) node.setAttribute(attribute, localized)
    }
    node.childNodes.forEach(applyNode)
  }

  const apply = (target = root) => {
    applying = true
    applyNode(target)
    queueMicrotask(() => {
      applying = false
    })
  }

  apply()
  const observer = new MutationObserver((mutations) => {
    if (applying) return
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') apply(mutation.target)
      else if (mutation.type === 'attributes') apply(mutation.target)
      else mutation.addedNodes.forEach((node) => apply(node))
    }
  })
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-label', 'title', 'placeholder', 'alt'],
  })
  return () => observer.disconnect()
}

export function createLocalizationStores() {
  return {
    originalText: new WeakMap(),
    lastText: new WeakMap(),
    originalAttributes: new WeakMap(),
    lastAttributes: new WeakMap(),
  }
}

function compileTemplate(source, target) {
  const names = []
  const pattern = escapeRegExp(source).replace(/\\\{([^}]+)\\\}/g, (_match, name) => {
    names.push(name)
    return '(.+?)'
  })
  return {
    regex: new RegExp(`^${pattern}$`, 'u'),
    render(values) {
      return names.reduce((result, name, index) => result.replaceAll(`{${name}}`, values[index]), target)
    },
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
