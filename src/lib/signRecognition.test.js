import { describe, expect, it } from 'vitest'
import {
  alignSequences,
  compactLandmarkFrame,
  compareAgainstReferences,
  compareSignSequences,
  identifySignSequence,
  resampleSequence,
  validateSequence,
} from './signRecognition.js'

const makeHand = ({ bend = 0, x = 0.5, y = 0.7 } = {}) => ({
  label: 'Right',
  points: Array.from({ length: 21 }, (_, index) => [
    x + ((index % 4) - 1.5) * 0.025,
    y - Math.floor(index / 4) * 0.035 + (index > 8 ? bend : 0),
    index * -0.001,
  ]),
})

const sequence = (options = {}) =>
  Array.from({ length: 30 }, (_, index) => ({ hands: [makeHand({ ...options, x: (options.x || 0.5) + index * (options.motion || 0) })] }))

describe('personalized sign recognition', () => {
  it('accepts a complete visible landmark sequence', () => {
    expect(validateSequence(sequence()).valid).toBe(true)
  })

  it('rejects captures with too many missing-hand frames', () => {
    const missing = sequence().map((frame, index) => (index < 22 ? { hands: [] } : frame))
    expect(validateSequence(missing).valid).toBe(false)
  })

  it('gives a strong score to the same shape and motion', () => {
    const result = compareSignSequences(sequence({ motion: 0.002 }), sequence({ motion: 0.002 }))
    expect(result.correct).toBe(true)
    expect(result.score).toBeGreaterThanOrEqual(95)
  })

  it('rejects a substantially different finger shape', () => {
    const result = compareSignSequences(sequence(), sequence({ bend: 0.14 }))
    expect(result.correct).toBe(false)
    expect(result.breakdown?.shape).toBeLessThan(72)
  })

  it('resamples variable captures to a stable length', () => {
    expect(resampleSequence(sequence().slice(0, 16), 30)).toHaveLength(30)
  })

  it('tempo-aligns the same motion performed at a different speed', () => {
    const reference = sequence({ motion: 0.002 })
    const slowerAttempt = Array.from({ length: 45 }, (_, index) => ({ hands: [makeHand({ x: 0.5 + index * 0.00132 })] }))
    expect(alignSequences(reference, slowerAttempt).length).toBeGreaterThanOrEqual(30)
    expect(compareSignSequences(reference, slowerAttempt).score).toBeGreaterThanOrEqual(85)
  })

  it('uses the closest of multiple teacher references', () => {
    const attempt = sequence({ motion: 0.002 })
    const result = compareAgainstReferences([sequence({ bend: 0.14 }), sequence({ motion: 0.002 })], attempt)
    expect(result.correct).toBe(true)
    expect(result.referenceCount).toBe(2)
  })

  it('identifies the closest sign without a preselected target', () => {
    const result = identifySignSequence(
      {
        Hello: [sequence({ bend: 0.14 })],
        Water: [sequence({ motion: 0.002 })],
      },
      sequence({ motion: 0.002 }),
    )

    expect(result.identified).toBe(true)
    expect(result.label).toBe('Water')
    expect(result.candidates[0]).toMatchObject({ label: 'Water' })
  })

  it('does not guess when two learned signs are equally close', () => {
    const attempt = sequence({ motion: 0.002 })
    const result = identifySignSequence({ Hello: [attempt], Goodbye: [attempt] }, attempt)

    expect(result.identified).toBe(false)
    expect(result.ambiguous).toBe(true)
    expect(result.candidates.map((candidate) => candidate.label)).toEqual(['Goodbye', 'Hello'])
  })

  it('reports that automatic identification needs a learned sign library', () => {
    const result = identifySignSequence({}, sequence())

    expect(result.valid).toBe(false)
    expect(result.message).toMatch(/at least one sign/i)
  })

  it('compacts holistic hand, face, and pose context', () => {
    const point = { x: 0.5, y: 0.5, z: 0 }
    const frame = compactLandmarkFrame({
      leftHandLandmarks: [Array.from({ length: 21 }, () => point)],
      rightHandLandmarks: [],
      faceLandmarks: [Array.from({ length: 468 }, () => point)],
      poseLandmarks: [Array.from({ length: 33 }, () => point)],
    })
    expect(frame.hands).toHaveLength(1)
    expect(frame.face).toHaveLength(8)
    expect(frame.pose).toHaveLength(9)
  })
})
