import { describe, expect, it } from 'vitest'
import { answerIslQuestion } from './islAssistant.js'

describe('ISL assistant', () => {
  it('answers a taught sign with its lesson link', () => {
    const response = answerIslQuestion('How do I sign Good morning?')

    expect(response.answer).toContain('Good morning')
    expect(response.action.to).toBe('/app/lesson/everyday-greetings')
  })

  it('creates an ISL-only conversation exercise', () => {
    const response = answerIslQuestion('Practise a short ISL conversation')

    expect(response.answer).toContain('Hello')
    expect(response.answer).toContain('Thank you')
    expect(response.action.to).toBe('/app/lesson/everyday-greetings')
  })

  it('explains the practice recognizer without claiming universal translation', () => {
    const response = answerIslQuestion('How does practice sign recognition work?')

    expect(response.answer).toMatch(/privately tracks/i)
    expect(response.answer).toMatch(/not a universal ISL translator/i)
  })

  it('declines unrelated and non-ISL sign-language questions', () => {
    expect(answerIslQuestion('Who won the cricket match?')).toMatchObject({ refused: true })
    expect(answerIslQuestion('Can you teach me ASL?').answer).toMatch(/only with Indian Sign Language/i)
  })
})
