import express from 'express'
import { LEVELS_PER_SESSION, buildLevelLesson, buildLevelMap } from '../data/levels.js'
import { lessons, publicLesson } from '../data/lessons.js'
import { signPracticePrompts } from '../../src/data/signVisuals.js'

export function createLessonsRouter() {
  const router = express.Router()

  // GET /api/lessons/offline-packs - downloadable vocabulary packs for offline PWA learning
  router.get('/offline-packs', (_req, res) => {
    const rawPacks = [
      {
        id: 'everyday-greetings',
        title: 'Everyday Greetings & Basics',
        description: 'Fundamental greetings, polite expressions, and everyday interaction signs.',
        category: 'Basic Communication',
        terms: ['Hello', 'Good morning', 'Thank you', 'Goodbye', 'Please', 'Help', 'Yes', 'No'],
        updatedAt: '2026-11-27T00:00:00.000Z',
      },
      {
        id: 'essential-needs',
        title: 'Essential Needs & Health',
        description: 'Signs for food, water, medical urgency, safety, and physical assistance.',
        category: 'Needs & Safety',
        terms: ['Water', 'Food', 'Medicine', 'Doctor', 'Pain', 'Emergency', 'Rest', 'Toilet'],
        updatedAt: '2026-11-27T00:00:00.000Z',
      },
      {
        id: 'alphabet-numbers',
        title: 'ISL Alphabet & Numerals',
        description: 'Complete standardized 2-handed manual alphabet (A-Z) and numerals (0-10).',
        category: 'Fingerspelling & Numbers',
        terms: [
          'A',
          'B',
          'C',
          'D',
          'E',
          'F',
          'G',
          'H',
          'I',
          'J',
          'K',
          'L',
          'M',
          'N',
          'O',
          'P',
          'Q',
          'R',
          'S',
          'T',
          'U',
          'V',
          'W',
          'X',
          'Y',
          'Z',
          '1',
          '2',
          '3',
          '4',
          '5',
          '6',
          '7',
          '8',
          '9',
          '10',
        ],
        updatedAt: '2026-11-27T00:00:00.000Z',
      },
      {
        id: 'core-curriculum',
        title: 'Comprehensive Core ISL Master Pack',
        description: 'All 6 curated session paths including multi-sign sentences and evaluation cues.',
        category: 'Complete Curriculum',
        terms: Object.keys(signPracticePrompts || {}),
        updatedAt: '2026-11-27T00:00:00.000Z',
      },
    ]

    const packs = rawPacks.map((pack) => ({
      ...pack,
      signCount: pack.terms.length,
    }))

    res.json({ packs, generatedAt: new Date().toISOString() })
  })

  router.get('/', (_req, res) => {
    res.json({ lessons: lessons.map((lesson) => publicLesson(buildLevelLesson(lesson, 1))) })
  })

  router.get('/:slug/levels', (req, res) => {
    const lesson = lessons.find((item) => item.slug === req.params.slug || item.id === req.params.slug)
    if (!lesson) return res.status(404).json({ message: 'Lesson session not found.' })
    res.json({ session: { ...publicLesson(lesson), levelCount: LEVELS_PER_SESSION }, levels: buildLevelMap() })

    return undefined
  })

  router.get('/:slug', (req, res) => {
    const lesson = lessons.find((item) => item.slug === req.params.slug || item.id === req.params.slug)
    if (!lesson) return res.status(404).json({ message: 'Lesson not found.' })
    res.json({ lesson: publicLesson(buildLevelLesson(lesson, String(req.query.level ?? 1))) })

    return undefined
  })

  return router
}
