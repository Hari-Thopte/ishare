import { describe, expect, it } from 'vitest'
import { lessons } from '../../server/data/lessons.js'
import { signPracticePrompts, signVisuals } from './signVisuals.js'

describe('ISL lesson visuals', () => {
  const words = lessons.flatMap((lesson) => lesson.words)

  it('provides a word-specific animated signer pose for every lesson word', () => {
    expect(words).toHaveLength(24)
    for (const word of words) {
      expect(signVisuals[word.term], `${word.term} needs a visual cue`).toMatchObject({
        handShape: expect.any(String),
        placement: expect.any(String),
        motion: expect.any(String),
        cue: expect.any(String),
      })
    }
  })

  it('links every word to a specific official demonstration', () => {
    for (const word of words) {
      expect(word.resourceUrl).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+$/)
    }
    expect(new Set(words.map((word) => word.resourceUrl)).size).toBe(words.length)
  })

  it('provides a meaning question for every practice answer', () => {
    for (const word of words) {
      expect(signPracticePrompts[word.term], `${word.term} needs a practice question`).toMatch(/\?$/)
      expect(signPracticePrompts[word.term].toLowerCase()).not.toContain(word.term.toLowerCase())
    }
  })

  it('provides a dedicated visual and official source for every sentence sign', () => {
    for (const lesson of lessons) {
      const sources = new Map([...lesson.words, ...(lesson.sentenceVocabulary || [])].map((word) => [word.term, word]))
      for (const sentence of lesson.sentences) {
        for (const term of sentence.signs) {
          expect(signVisuals[term], `${sentence.term} needs a visual for ${term}`).toBeDefined()
          expect(sources.get(term)?.resourceUrl, `${sentence.term} needs an official source for ${term}`).toMatch(/^https:\/\//)
        }
      }
    }
  })
})
