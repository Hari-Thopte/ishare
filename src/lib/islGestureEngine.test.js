import { describe, expect, it } from 'vitest'
import { islGestureDatabase } from '../data/islGestures.js'
import { blendGestureSamples, compileISLSequence, sampleISLGesture } from './islGestureEngine.js'
import {
  compareGestureSample,
  compareGestureSequenceSamples,
  defaultGestureValidationWeights,
  normalizeValidationWeights,
  validateGestureDatabase,
  validateGestureSequence,
} from './islGestureValidation.js'

/** Samples a gesture that is known to exist in the database. */
const sample = (/** @type {Parameters<typeof sampleISLGesture>} */ ...args) =>
  /** @type {NonNullable<ReturnType<typeof sampleISLGesture>>} */ (sampleISLGesture(...args))

describe('structured ISL gesture engine', () => {
  it('validates every configured sign without presenting internal checks as benchmark accuracy', () => {
    const report = validateGestureDatabase()

    expect(report.valid).toBe(true)
    expect(report.gestureCount).toBe(28)
    for (const [term, result] of Object.entries(report.results)) {
      expect(result.warnings).toContain('No expert-reviewed benchmark score is attached; do not claim a percentage accuracy.')
      expect(islGestureDatabase[term].reference.resourceUrl).toMatch(/^https:\/\//)
      expect(islGestureDatabase[term].reference.educatorReviewStatus).toBe('pending')
    }
  })

  it('samples finite wrist, hand, and finger values for one- and two-handed signs', () => {
    for (const term of Object.keys(islGestureDatabase)) {
      const pose = sample(term, 0.43)
      for (const hand of [pose.right, pose.left]) {
        expect(hand.target.every(Number.isFinite), term).toBe(true)
        expect(hand.rotation.every(Number.isFinite), term).toBe(true)
        expect(Object.values(hand.fingers).every(Number.isFinite), term).toBe(true)
        expect(Object.values(hand.splay).every(Number.isFinite), term).toBe(true)
        expect(Object.values(hand.fingerJoints)).toHaveLength(5)
        for (const joints of Object.values(hand.fingerJoints)) {
          expect(joints).toHaveLength(3)
          expect(joints.flatMap(Object.values).every(Number.isFinite), term).toBe(true)
        }
        expect(hand.elbowHint.every(Number.isFinite), term).toBe(true)
      }
    }

    expect(sample('Hello', 0.5).left.active).toBe(false)
    expect(sample('How', 0.5).left.active).toBe(true)
  })

  it('matches the official Food sign path: gathered fingertips rise to the lips and hold', () => {
    const start = sample('Food', 0)
    const contact = sample('Food', 0.55)
    const finish = sample('Food', 1)

    expect(start.right.target[1]).toBeGreaterThanOrEqual(1.35)
    expect(contact.right.target[1] - start.right.target[1]).toBeGreaterThan(0.15)
    expect(contact.right.target[1] - start.right.target[1]).toBeLessThan(0.2)
    expect(contact.right.target).toEqual([-0.12, 1.52, 0.38])
    expect(contact.right.rotation).toEqual([0.08, -0.55, -0.9])
    expect(contact.right.fingers.index).toBeGreaterThan(start.right.fingers.index)
    expect(contact.right.fingers.index).toBeLessThan(0.45)
    expect(contact.right.splay.index).toBeGreaterThan(0)
    expect(contact.right.splay.pinky).toBeLessThan(0)
    expect(finish.right.target).toEqual(start.right.target)
  })

  it('compiles and validates a multi-sign sentence in order', () => {
    const sequence = compileISLSequence(['Hello', 'You', 'How'])
    const validation = validateGestureSequence(['Hello', 'You', 'How'])

    expect(sequence.items.map((item) => item.term)).toEqual(['Hello', 'You', 'How'])
    expect(sequence.items[1].startsAt).toBeGreaterThan(0)
    expect(sequence.durationSeconds).toBeGreaterThan(6)
    expect(validation).toMatchObject({ valid: true, signs: ['Hello', 'You', 'How'] })
  })

  it('keeps a static support hand stable during dominant-hand contact signs', () => {
    const nightStart = sample('Night', 0.12)
    const nightContact = sample('Night', 0.4)

    expect(nightStart.left.target).toEqual(nightContact.left.target)
    expect(nightStart.right.target).not.toEqual(nightContact.right.target)
    expect(islGestureDatabase.Night.movement.coordination).toBe('dominant-over-static-support')
  })

  it('uses smooth endpoint-preserving transitions between signs', () => {
    const hello = sample('Hello', 0.25)
    const thanks = sample('Thank you', 0.25)

    expect(blendGestureSamples(hello, thanks, 0).right.target).toEqual(hello.right.target)
    expect(blendGestureSamples(hello, thanks, 1).right.target).toEqual(thanks.right.target)
    expect(blendGestureSamples(hello, thanks, 0.5).right.target).not.toEqual(hello.right.target)
  })

  it('labels exact internal conformance separately from expert validation', () => {
    const observed = { ...sample('Hello', 0.5), phase: 0.5 }
    const result = compareGestureSample('Hello', observed)

    expect(result.conformanceScore).toBe(100)
    expect(result.accuracyScore).toBeNull()
    expect(result.benchmarkValidated).toBe(false)
    expect(result.note).toContain('not a validated ISL accuracy percentage')
  })

  it('uses configurable normalized weights for seven conformance dimensions', () => {
    expect(Object.keys(defaultGestureValidationWeights)).toEqual([
      'fingerConfiguration',
      'palmOrientation',
      'wristPosition',
      'handPosition',
      'armMovement',
      'movementTrajectory',
      'timing',
    ])
    const weights = normalizeValidationWeights({ fingerConfiguration: 2, palmOrientation: 1 })
    expect(Object.values(weights).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1)
    expect(weights.fingerConfiguration).toBeGreaterThan(weights.palmOrientation)
  })

  it('compares complete motion sequences without mislabeling internal conformance as accuracy', () => {
    const samples = [0, 0.25, 0.5, 0.75, 1].map((phase) => sample('Food', phase))
    const result = compareGestureSequenceSamples('Food', samples, { observedDurationSeconds: islGestureDatabase.Food.durationSeconds })

    expect(result.conformanceScore).toBe(100)
    expect(result.accuracyScore).toBeNull()
    expect(result.benchmarkValidated).toBe(false)
    expect(result.metrics.movementTrajectory).toBe(100)
  })

  it('requires approved reviewer evidence before exposing an accuracy score', () => {
    const observed = sample('Hello', 0.5)
    const unapproved = compareGestureSample('Hello', observed, {
      expertReviewedReference: true,
      referenceEvidence: { reviewedBy: 'ISL educator', resourceUrl: 'https://example.test/reference', reviewStatus: 'pending' },
    })
    const approved = compareGestureSample('Hello', observed, {
      expertReviewedReference: true,
      referenceEvidence: { reviewedBy: 'ISL educator', datasetId: 'review-set-1', reviewStatus: 'approved' },
    })

    expect(unapproved.accuracyScore).toBeNull()
    expect(approved.accuracyScore).toBe(100)
    expect(approved.benchmarkValidated).toBe(true)
  })
})
