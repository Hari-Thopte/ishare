import { describe, expect, it } from 'vitest'
import { evaluateSentenceSequence } from './sentenceRecognition.js'

describe('evaluateSentenceSequence', () => {
  it('rejects empty inputs gracefully', () => {
    expect(evaluateSentenceSequence([], [])).toEqual(expect.objectContaining({ valid: false }))
    expect(evaluateSentenceSequence(['Hello'], Array(5).fill({}))).toEqual(
      expect.objectContaining({ valid: false, message: expect.stringMatching(/too short/i) }),
    )
  })

  it('evaluates multi-token sign sentences', () => {
    // 30 sample frames
    const frames = Array.from({ length: 30 }, (_, index) => ({
      hands: [{ label: 'Right', points: Array(21).fill([0.5, 0.5, 0]) }],
      face: [],
      pose: [],
      timestamp: index * 100,
    }))

    const templates = {
      Hello: [frames.slice(0, 15)],
      Friend: [frames.slice(15, 30)],
    }

    const result = evaluateSentenceSequence(['Hello', 'Friend'], frames, templates)
    expect(result.valid).toBe(true)
    expect(result.totalTokens).toBe(2)
    expect(result.tokenResults).toHaveLength(2)
    expect(result.tokenResults?.[0].term).toBe('Hello')
    expect(result.tokenResults?.[1].term).toBe('Friend')
  })
})
