import { describe, expect, it } from 'vitest'
import { analyzeSignPerformance } from './signComparisonEngine.js'

describe('analyzeSignPerformance', () => {
  it('returns fallback analysis when attemptFrames is empty', () => {
    const result = analyzeSignPerformance([], [], 'Hello')
    expect(result).toMatchObject({
      term: 'Hello',
      overallScore: 0,
      confidence: 'insufficient-data',
    })
    expect(result.keyframeBreakdown).toEqual([])
    expect(result.commonMistakes).toEqual([])
  })

  it('evaluates all 5 formational dimensions with synthetic frames', () => {
    // Generate synthetic attempt frames with hands, face, and pose
    const mockAttempt = Array.from({ length: 15 }, (_, i) => ({
      hands: [
        {
          points: Array.from({ length: 21 }, () => [0.5, 0.4 - i * 0.01, 0]),
        },
      ],
      face: Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.3, z: 0 })),
      pose: [
        [0.5, 0.3, 0],
        [0.4, 0.45, 0],
        [0.6, 0.45, 0],
        [0.5, 0.7, 0],
      ],
    }))

    const mockRef = Array.from({ length: 15 }, (_, i) => ({
      hands: [
        {
          points: Array.from({ length: 21 }, () => [0.5, 0.4 - i * 0.01, 0]),
        },
      ],
    }))

    const result = analyzeSignPerformance(mockAttempt, mockRef, 'Hello')

    expect(result.term).toBe('Hello')
    expect(result.overallScore).toBeGreaterThanOrEqual(50)
    expect(result.overallScore).toBeLessThanOrEqual(100)

    // Verify 5 dimensions
    expect(result.dimensions).toHaveProperty('handShape')
    expect(result.dimensions).toHaveProperty('orientation')
    expect(result.dimensions).toHaveProperty('trajectory')
    expect(result.dimensions).toHaveProperty('facialExpression')
    expect(result.dimensions).toHaveProperty('bodyPositioning')

    expect(result.dimensions.handShape.score).toBeGreaterThan(0)
    expect(result.dimensions.orientation.score).toBeGreaterThan(0)
    expect(result.dimensions.trajectory.score).toBeGreaterThan(0)
    expect(result.dimensions.facialExpression.score).toBeGreaterThan(0)
    expect(result.dimensions.bodyPositioning.score).toBeGreaterThan(0)

    // Keyframe breakdown
    expect(result.keyframeBreakdown.length).toBeGreaterThan(0)
    expect(result.keyframeBreakdown[0]).toMatchObject({
      index: 1,
      phaseName: expect.any(String),
      timeLabel: expect.any(String),
    })
  })

  it('detects common mistakes like dropped signing space', () => {
    // Synthetic frames where pose points indicate low hands/dropped elbows
    const mockLowFrames = Array.from({ length: 10 }, () => ({
      hands: [
        {
          // wrist way below chest (y > 0.9)
          points: Array.from({ length: 21 }, () => [0.5, 0.95, 0]),
        },
      ],
      face: [],
      pose: [
        [0.5, 0.2, 0], // nose
        [0.4, 0.3, 0], // l shoulder
        [0.6, 0.3, 0], // r shoulder
        [0.5, 0.5, 0], // mid hip
      ],
    }))

    const result = analyzeSignPerformance(mockLowFrames, [], 'Thank you')
    expect(result.dimensions.bodyPositioning.score).toBeLessThan(75)
    expect(result.commonMistakes.some((m) => m.id === 'dropped-signing-space')).toBe(true)
  })

  it('evaluates interrogative question sign Non-Manual Markers', () => {
    const mockFrames = Array.from({ length: 10 }, () => ({
      hands: [{ points: Array.from({ length: 21 }, () => [0.5, 0.5, 0]) }],
      face: [],
      pose: [],
    }))

    const whyResult = analyzeSignPerformance(mockFrames, [], 'Why')
    expect(whyResult.dimensions.facialExpression).toBeDefined()
    expect(whyResult.dimensions.facialExpression.rating).toMatch(/Missing Non-Manual Marker|Untracked/i)
  })
})
