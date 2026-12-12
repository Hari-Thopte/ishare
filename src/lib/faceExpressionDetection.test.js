import { describe, expect, it } from 'vitest'
import { analyzeFacialExpressions } from './faceExpressionDetection.js'

describe('analyzeFacialExpressions', () => {
  it('handles missing or insufficient face points gracefully', () => {
    expect(analyzeFacialExpressions([])).toEqual(
      expect.objectContaining({ available: false, eyebrowsRaised: false, eyebrowsFurrowed: false }),
    )
    expect(analyzeFacialExpressions(null)).toEqual(expect.objectContaining({ available: false }))
  })

  it('detects raised eyebrows when distance between eye and brow is elevated', () => {
    // Generate synthetic face points array with 468 points
    const points = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
    points[10] = { x: 0.5, y: 0.2, z: 0 } // Forehead
    points[152] = { x: 0.5, y: 0.8, z: 0 } // Chin (height = 0.6)
    // Raised brow: brow is high (y=0.36), eye is at y=0.45 -> diff = 0.09 / 0.6 = 0.15 > 0.095
    points[105] = { x: 0.4, y: 0.36, z: 0 }
    points[159] = { x: 0.4, y: 0.45, z: 0 }
    points[334] = { x: 0.6, y: 0.36, z: 0 }
    points[386] = { x: 0.6, y: 0.45, z: 0 }

    const result = analyzeFacialExpressions(points)
    expect(result.available).toBe(true)
    expect(result.eyebrowsRaised).toBe(true)
    expect(result.feedback).toMatch(/eyebrows raised/i)
  })

  it('detects furrowed eyebrows when distance between inner brows is compressed', () => {
    const points = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
    points[10] = { x: 0.5, y: 0.2, z: 0 }
    points[152] = { x: 0.5, y: 0.8, z: 0 }
    // Normal elevation
    points[105] = { x: 0.4, y: 0.42, z: 0 }
    points[159] = { x: 0.4, y: 0.46, z: 0 }
    points[334] = { x: 0.6, y: 0.42, z: 0 }
    points[386] = { x: 0.6, y: 0.46, z: 0 }
    // Inner brows close together: 0.485 and 0.515 -> diff = 0.03 / 0.6 = 0.05 < 0.065
    points[107] = { x: 0.485, y: 0.42, z: 0 }
    points[336] = { x: 0.515, y: 0.42, z: 0 }

    const result = analyzeFacialExpressions(points)
    expect(result.available).toBe(true)
    expect(result.eyebrowsFurrowed).toBe(true)
    expect(result.feedback).toMatch(/eyebrows furrowed/i)
  })
})
