import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadLocale, translateContent } from '../src/i18n/contentTranslations.js'
import { lessons } from '../server/data/lessons.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')
const files = await collect(root)
const phrases = new Map()
const jsxText = />\s*([^<>{}\n][^<>{}]*?[A-Za-z][^<>{}]*?)\s*</g
const textProps = /\b(?:aria-label|title|copy|eyebrow|label|placeholder)="([^"]*[A-Za-z][^"]*)"/g

for (const file of files.filter((entry) => entry.endsWith('.jsx') && !entry.includes('.test.'))) {
  const source = await readFile(file, 'utf8')
  for (const pattern of [jsxText, textProps]) {
    pattern.lastIndex = 0
    for (const match of source.matchAll(pattern)) {
      const phrase = match[1].replace(/\s+/g, ' ').trim()
      if (phrase) phrases.set(phrase, path.relative(root, file))
    }
  }
}

for (const lesson of lessons) {
  for (const field of ['title', 'eyebrow', 'description', 'level']) phrases.set(lesson[field], 'server/data/lessons.js')
  for (const item of [...lesson.words, ...(lesson.sentenceVocabulary || [])]) {
    phrases.set(item.term, 'server/data/lessons.js')
    phrases.set(item.context, 'server/data/lessons.js')
  }
}

const allowed = /^(?:Ishare|Ishare ISL Guide|ISL|ISLRTC|XP|MVP|Harshika Thopte|you@example\.com|demo@ishare\.app|\d+(?:[.:/]\d+)*|[A-D])$/i
const looksLikeCode =
  /[{}=;]|\b(?:return|const|expect|navigate|navigator|target\.|level\.|status\s*===|checked\s*&&|currentLevel\s*\?|loadState\s*===)\b|^\W*[()[\]]/
const localeCodes = ['hi', 'ta', 'mr', 'kn', 'ml']
await Promise.all(localeCodes.map(loadLocale))
const missing = [...phrases]
  .map(([phrase, file]) => [phrase, file, localeCodes.filter((code) => translateContent(phrase, code) === phrase)])
  .filter(([phrase, _file, locales]) => !allowed.test(phrase) && !looksLikeCode.test(phrase) && locales.length)
  .sort(([left], [right]) => left.localeCompare(right))

if (missing.length) {
  console.error(`Missing localization for ${missing.length} visible phrases:`)
  for (const [phrase, file, locales] of missing) console.error(`- ${phrase} [${locales.join(', ')}] (${file})`)
  process.exitCode = 1
} else {
  console.log(`Localization audit passed for ${phrases.size} visible phrases.`)
}

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const target = path.join(directory, entry.name)
      return entry.isDirectory() ? collect(target) : [target]
    }),
  )
  return nested.flat()
}
