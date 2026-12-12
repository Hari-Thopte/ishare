import { describe, expect, it } from 'vitest'
import { ISL_QUESTION_TYPES, validateAssessmentQuestions } from './assessments.js'
import { lessons } from './lessons.js'
import { buildLevelLesson, buildLevelMap, parseProgressKey, progressKey } from './levels.js'

describe('100-level session progression', () => {
  it('creates 100 increasingly difficult levels for every session', () => {
    const levels = buildLevelMap()
    expect(levels).toHaveLength(100)
    for (let index = 1; index < levels.length; index += 1) {
      expect(levels[index].difficulty).toBeGreaterThan(levels[index - 1].difficulty)
      if (levels[index].level !== 51) expect(levels[index].timeLimitSeconds).toBeLessThan(levels[index - 1].timeLimitSeconds)
      expect(levels[index].masteryScore).toBeGreaterThanOrEqual(levels[index - 1].masteryScore)
      expect(levels[index].questionCount).toBe(4)
      expect(levels[index].xpReward).toBeGreaterThan(levels[index - 1].xpReward)
    }
  })

  it('gives every Hard quiz at least 25 seconds', () => {
    const hardLevels = buildLevelMap().slice(50)

    expect(hardLevels[0].timeLimitSeconds).toBe(30)
    expect(hardLevels[hardLevels.length - 1].timeLimitSeconds).toBe(25)
    expect(hardLevels.every((level) => level.timeLimitSeconds >= 25)).toBe(true)
    expect(hardLevels.every((level) => level.cueVisibleSeconds === level.timeLimitSeconds)).toBe(true)
  })

  it('builds valid beginner and expert quizzes for each curriculum session', () => {
    for (const lesson of lessons) {
      const beginner = buildLevelLesson(lesson, 1)
      const expert = buildLevelLesson(lesson, 100)
      expect(beginner.quiz).toHaveLength(4)
      expect(expert.quiz).toHaveLength(4)
      expect(expert.masteryScore).toBeGreaterThan(beginner.masteryScore)
      expect(beginner).toMatchObject({ contentMode: 'words', sentenceLength: 0 })
      expect(expert).toMatchObject({ contentMode: 'sentences', sentenceLength: 4 })
      expert.words.forEach((sentence) => expect(sentence.signs).toHaveLength(4))
      expert.quiz.forEach((question) => {
        expect(question.answer).toBeGreaterThanOrEqual(0)
        expect(question.answer).toBeLessThan(4)
        expect(question.promptSigns).toHaveLength(4)
        expect(new Set(question.options).size).toBe(question.options.length)
      })
      expect(expert.quiz.map((question) => question.type)).toEqual(Object.values(ISL_QUESTION_TYPES))
      expect(expert.quiz.filter((question) => question.visualQuestion)).toHaveLength(2)
      expect(validateAssessmentQuestions(expert.quiz).valid).toBe(true)
    }
  })

  it('switches every category from words to progressively longer sentences after level 50', () => {
    for (const lesson of lessons) {
      const wordLevel = buildLevelLesson(lesson, 50)
      const firstSentenceLevel = buildLevelLesson(lesson, 51)
      const threeSignLevel = buildLevelLesson(lesson, 66)
      const fourSignLevel = buildLevelLesson(lesson, 81)

      expect(wordLevel.contentMode).toBe('words')
      expect(wordLevel.quiz.every((question) => !question.promptSigns)).toBe(true)
      expect(firstSentenceLevel.contentMode).toBe('sentences')
      expect(firstSentenceLevel.words.every((sentence) => 'signs' in sentence && sentence.signs.length === 2)).toBe(true)
      expect(threeSignLevel.words.every((sentence) => 'signs' in sentence && sentence.signs.length === 3)).toBe(true)
      expect(fourSignLevel.words.every((sentence) => 'signs' in sentence && sentence.signs.length === 4)).toBe(true)
    }
  })

  it('uses complete conversational greeting sentences in Hard mode', () => {
    const greetings = lessons.find((lesson) => lesson.id === 'greetings')
    if (!greetings) throw new Error('Expected greetings lesson')
    const level51 = buildLevelLesson(greetings, 51)
    const level66 = buildLevelLesson(greetings, 66)

    expect(level51.words[0].term).toBe('Hello, it is good to see you.')
    expect(level66.words.map((sentence) => sentence.term)).toContain('Hello, how are you?')
    expect(level66.words.map((sentence) => sentence.term)).toContain('Goodbye, have a great night.')
    expect(
      level66.words.every(
        (sentence) => 'signSources' in sentence && 'signs' in sentence && sentence.signSources.length === sentence.signs.length,
      ),
    ).toBe(true)
  })

  it('gives all 100 levels in every course four unique assessment targets and roles', () => {
    for (const lesson of lessons) {
      for (let level = 1; level <= 100; level += 1) {
        const challenge = buildLevelLesson(lesson, level)
        expect(challenge.words).toHaveLength(4)
        expect(challenge.quiz).toHaveLength(4)
        expect(new Set(challenge.quiz.map((question) => question.promptTerm)).size).toBe(4)
        expect(challenge.quiz.map((question) => question.type)).toEqual(Object.values(ISL_QUESTION_TYPES))
        expect(challenge.quiz.flatMap((question) => question.options)).toHaveLength(16)
        expect(new Set(challenge.quiz.flatMap((question) => question.options)).size).toBe(16)
        const signChoice = challenge.quiz[1]
        expect(signChoice.signOptions).toHaveLength(4)
        expect(new Set(signChoice.signOptions.map((option) => option.term)).size).toBe(4)
        expect(signChoice.signOptions[signChoice.answer].term).toBe(signChoice.promptTerm)
        challenge.quiz.forEach((question) => {
          expect(question.reference.resourceUrl).toMatch(/^https:\/\//)
          expect(question.expertReviewStatus).toBe('pending')
        })
        expect(validateAssessmentQuestions(challenge.quiz), `${lesson.id} level ${level}`).toMatchObject({ valid: true, errors: [] })
      }
    }
  })

  it('gives every quiz question a unique id and unique wording across the full curriculum', () => {
    const questionIds = new Set()
    const questionWording = new Set()

    for (const lesson of lessons) {
      for (let level = 1; level <= 100; level += 1) {
        const challenge = buildLevelLesson(lesson, level)
        for (const question of challenge.quiz) {
          expect(questionIds.has(question.questionId), `duplicate quiz id: ${question.questionId}`).toBe(false)
          expect(questionWording.has(question.question), `duplicate quiz wording: ${question.question}`).toBe(false)
          questionIds.add(question.questionId)
          questionWording.add(question.question)
        }
      }
    }

    expect(questionIds.size).toBe(2_400)
    expect(questionWording.size).toBe(questionIds.size)
  })

  it('round-trips composite progress identifiers', () => {
    expect(parseProgressKey(progressKey('greetings', 67))).toEqual({ sessionId: 'greetings', level: 67 })
  })
})
