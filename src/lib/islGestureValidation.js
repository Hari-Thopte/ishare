import { islGestureDatabase } from '../data/islGestures.js'
import { compileISLSequence, sampleISLGesture } from './islGestureEngine.js'

const requiredGestureFields = [
  'signId',
  'meaning',
  'language',
  'handUsage',
  'hands',
  'movement',
  'durationSeconds',
  'transitionSeconds',
  'reference',
]

export const defaultGestureValidationWeights = Object.freeze({
  fingerConfiguration: 0.25,
  palmOrientation: 0.15,
  wristPosition: 0.1,
  handPosition: 0.15,
  armMovement: 0.15,
  movementTrajectory: 0.15,
  timing: 0.05,
})

export function validateGestureDefinition(gesture) {
  const errors = []
  const warnings = []
  for (const field of requiredGestureFields) if (gesture?.[field] == null) errors.push(`Missing ${field}.`)
  if (gesture?.language !== 'ISL') errors.push('Gesture language must be ISL.')
  if (!['one-handed', 'two-handed'].includes(gesture?.handUsage)) errors.push('Hand usage must be one-handed or two-handed.')
  if (!gesture?.reference?.sourceName || !gesture?.reference?.resourceUrl) errors.push('Gesture needs reference provenance.')
  if (gesture?.reference?.resourceUrl && !/^https:\/\//.test(gesture.reference.resourceUrl))
    errors.push('Gesture reference must use HTTPS.')

  for (const side of ['right', 'left']) {
    const hand = gesture?.hands?.[side]
    if (!hand) {
      errors.push(`Missing ${side} hand data.`)
      continue
    }
    if (!hand.shape) errors.push(`Missing ${side} hand shape.`)
    if (hand.fingerSplay && !Object.values(hand.fingerSplay).every(Number.isFinite)) errors.push(`${side} hand has invalid finger splay.`)
    if (!validVector(hand.armPosition?.elbowHint)) errors.push(`${side} hand needs a finite elbow hint.`)
    if (!validFingerJoints(hand.fingerJoints)) errors.push(`${side} hand needs three finite joint rotations for every finger.`)
    if (!Array.isArray(hand.keyframes) || hand.keyframes.length < 2) errors.push(`${side} hand needs at least two keyframes.`)

    let previousTime = -1
    for (const frame of hand.keyframes || []) {
      if (!Number.isFinite(frame.time) || frame.time < 0 || frame.time > 1 || frame.time < previousTime)
        errors.push(`${side} hand has invalid keyframe timing.`)
      previousTime = frame.time
      if (!validVector(frame.position)) errors.push(`${side} hand has an invalid position keyframe.`)
      if (!validVector(frame.rotation)) errors.push(`${side} hand has an invalid wrist rotation keyframe.`)
      if (!validVector(frame.elbowHint)) errors.push(`${side} hand has an invalid elbow keyframe.`)
      if (!validFingerJoints(frame.fingerJoints)) errors.push(`${side} hand has invalid finger-joint keyframes.`)
      if (!Object.values(frame.fingerConfiguration || {}).every(Number.isFinite)) errors.push(`${side} hand has invalid finger keyframes.`)
    }

    const keyframes = hand.keyframes || []
    if (keyframes.length && (keyframes[0].time !== 0 || keyframes.at(-1).time !== 1))
      errors.push(`${side} hand keyframes must cover phase 0 through 1.`)
    if (hand.active && hand.movementType !== 'still' && distinctPoseFrames(keyframes) < 2)
      errors.push(`${side} hand movement needs more than one distinct trajectory pose.`)
  }

  if (gesture?.reference?.educatorReviewStatus !== 'approved') warnings.push('Gesture still requires review by a qualified ISL educator.')
  if (gesture?.validation?.benchmarkAccuracy == null)
    warnings.push('No expert-reviewed benchmark score is attached; do not claim a percentage accuracy.')
  return { valid: errors.length === 0, errors: [...new Set(errors)], warnings: [...new Set(warnings)] }
}

export function validateGestureDatabase(database = islGestureDatabase) {
  const results = Object.fromEntries(Object.entries(database).map(([term, gesture]) => [term, validateGestureDefinition(gesture)]))
  const invalidTerms = Object.entries(results)
    .filter(([, result]) => !result.valid)
    .map(([term]) => term)
  return { valid: invalidTerms.length === 0, invalidTerms, results, gestureCount: Object.keys(database).length }
}

export function validateGestureSequence(terms) {
  try {
    const sequence = compileISLSequence(terms)
    return {
      valid: sequence.items.length > 0,
      errors: [],
      durationSeconds: sequence.durationSeconds,
      signs: sequence.items.map((item) => item.term),
    }
  } catch (error) {
    return { valid: false, errors: [error.message], durationSeconds: 0, signs: [] }
  }
}

export function compareGestureSample(
  term,
  observed,
  {
    expertReviewedReference = false,
    referenceEvidence = /** @type {{ reviewed?: boolean, reviewedBy?: string, reviewStatus?: string, sourceName?: string, resourceUrl?: string, datasetId?: string } | null} */ (
      null
    ),
    weights = defaultGestureValidationWeights,
  } = {},
) {
  const expected = sampleISLGesture(term, observed?.phase ?? 0.5)
  if (!expected || !observed) return missingComparison()
  const metrics = scorePose(expected, observed)
  return comparisonResult(metrics, weights, expertReviewedReference, referenceEvidence)
}

export function compareGestureSequenceSamples(
  term,
  observedSamples,
  {
    observedDurationSeconds = /** @type {number|null} */ (null),
    expertReviewedReference = false,
    referenceEvidence = /** @type {{ reviewed?: boolean, reviewedBy?: string, reviewStatus?: string, sourceName?: string, resourceUrl?: string, datasetId?: string } | null} */ (
      null
    ),
    weights = defaultGestureValidationWeights,
  } = {},
) {
  const gesture = islGestureDatabase[term]
  if (!gesture || !Array.isArray(observedSamples) || observedSamples.length < 2)
    return missingComparison('A gesture sequence needs at least two samples.')
  const expectedSamples = observedSamples.map((sample, index) =>
    sampleISLGesture(term, sample.phase ?? index / Math.max(1, observedSamples.length - 1)),
  )
  const frameMetrics = expectedSamples.map((expected, index) => scorePose(expected, observedSamples[index]))
  const metrics = Object.fromEntries(
    Object.keys(defaultGestureValidationWeights).map((metric) => [metric, Math.round(average(frameMetrics.map((frame) => frame[metric])))]),
  )
  metrics.movementTrajectory = Math.round(trajectoryScore(expectedSamples, observedSamples))
  metrics.timing = Math.round(durationScore(gesture.durationSeconds, observedDurationSeconds ?? gesture.durationSeconds))
  return comparisonResult(metrics, weights, expertReviewedReference, referenceEvidence)
}

/** @param {Record<string, number>} [weights] */
export function normalizeValidationWeights(weights = defaultGestureValidationWeights) {
  const merged = Object.fromEntries(
    Object.keys(defaultGestureValidationWeights).map((metric) => {
      const value = Number(weights?.[metric])
      return [metric, Number.isFinite(value) && value >= 0 ? value : defaultGestureValidationWeights[metric]]
    }),
  )
  const total = Object.values(merged).reduce((sum, value) => sum + value, 0)
  if (total <= 0) return { ...defaultGestureValidationWeights }
  return Object.fromEntries(Object.entries(merged).map(([metric, value]) => [metric, value / total]))
}

function scorePose(expected, observed) {
  const activeSides = ['right', 'left'].filter((side) => expected[side]?.active || observed[side]?.active)
  const sides = activeSides.length ? activeSides : ['right']
  const handMetric = (scorer) => average(sides.map((side) => scorer(expected[side], observed[side])))
  const position = handMetric((expectedHand, observedHand) => distanceScore(expectedHand?.target, observedHand?.target, 0.35))
  return {
    fingerConfiguration: Math.round(
      handMetric((expectedHand, observedHand) => fingerJointScore(expectedHand?.fingerJoints, observedHand?.fingerJoints)),
    ),
    palmOrientation: Math.round(
      handMetric((expectedHand, observedHand) =>
        angleScore(expectedHand?.palmOrientation, observedHand?.palmOrientation || observedHand?.rotation),
      ),
    ),
    wristPosition: Math.round(handMetric((expectedHand, observedHand) => distanceScore(expectedHand?.target, observedHand?.target, 0.22))),
    handPosition: Math.round(position),
    armMovement: Math.round(
      handMetric((expectedHand, observedHand) => distanceScore(expectedHand?.elbowHint, observedHand?.elbowHint, 0.4)),
    ),
    movementTrajectory: Math.round(position),
    timing: Math.round(phaseScore(expected.phase, observed.phase ?? expected.phase)),
  }
}

function comparisonResult(metrics, weights, expertReviewedReference, referenceEvidence) {
  const normalizedWeights = normalizeValidationWeights(weights)
  const conformanceScore = Math.round(
    Object.entries(normalizedWeights).reduce((score, [metric, weight]) => score + (metrics[metric] || 0) * weight, 0),
  )
  const benchmarkValidated = Boolean(
    expertReviewedReference &&
    referenceEvidence?.reviewedBy &&
    (referenceEvidence?.datasetId || referenceEvidence?.resourceUrl) &&
    referenceEvidence?.reviewStatus === 'approved',
  )
  return {
    valid: true,
    conformanceScore,
    accuracyScore: benchmarkValidated ? conformanceScore : null,
    benchmarkValidated,
    metrics,
    weights: normalizedWeights,
    note: benchmarkValidated
      ? 'Compared with approved expert-reviewed reference evidence.'
      : 'Internal pose conformance only; this is not a validated ISL accuracy percentage.',
  }
}

function missingComparison(message = 'Missing gesture sample.') {
  return {
    valid: false,
    conformanceScore: 0,
    accuracyScore: null,
    benchmarkValidated: false,
    errors: [message],
  }
}

function validVector(vector) {
  return Array.isArray(vector) && vector.length === 3 && vector.every(Number.isFinite)
}

function validFingerJoints(joints) {
  return ['thumb', 'index', 'middle', 'ring', 'pinky'].every(
    (finger) =>
      Array.isArray(joints?.[finger]) &&
      joints[finger].length === 3 &&
      joints[finger].every(
        (joint) =>
          joint &&
          ['flexion', 'abduction', 'twist'].every((axis) => Number.isFinite(joint[axis])) &&
          joint.flexion >= -0.12 &&
          joint.flexion <= 1.45 &&
          Math.abs(joint.abduction) <= 0.7 &&
          Math.abs(joint.twist) <= 0.5,
      ),
  )
}

function distinctPoseFrames(keyframes) {
  return new Set(
    keyframes.map((frame) => [...(frame.position || []), ...(frame.rotation || [])].map((value) => value.toFixed(4)).join(',')),
  ).size
}

function distanceScore(expected, observed, tolerance) {
  if (!expected || !observed) return 0
  const distance = Math.hypot(...expected.map((value, index) => value - observed[index]))
  return Math.max(0, 100 * (1 - distance / tolerance))
}

function angleScore(expected, observed) {
  if (!expected || !observed) return 0
  const distance = Math.hypot(...expected.map((value, index) => wrapAngle(value - observed[index])))
  return Math.max(0, 100 * (1 - distance / Math.PI))
}

function fingerJointScore(expected, observed) {
  if (!expected || !observed) return 0
  const scores = []
  for (const finger of Object.keys(expected)) {
    for (let segment = 0; segment < expected[finger].length; segment += 1) {
      const expectedJoint = expected[finger][segment]
      const observedJoint = observed[finger]?.[segment]
      if (!observedJoint) {
        scores.push(0)
        continue
      }
      scores.push(
        average([
          componentScore(expectedJoint.flexion, observedJoint.flexion, 1.45),
          componentScore(expectedJoint.abduction, observedJoint.abduction, 0.7),
          componentScore(expectedJoint.twist, observedJoint.twist, 0.5),
        ]),
      )
    }
  }
  return average(scores)
}

function componentScore(expected, observed, range) {
  return Math.max(0, 100 * (1 - Math.abs(expected - observed) / range))
}

function phaseScore(expected, observed) {
  if (!Number.isFinite(expected) || !Number.isFinite(observed)) return 0
  return Math.max(0, 100 * (1 - Math.abs(expected - observed) / 0.2))
}

function trajectoryScore(expectedSamples, observedSamples) {
  const scores = []
  for (const side of ['right', 'left']) {
    const expectedTrack = expectedSamples.filter((sample) => sample[side].active).map((sample) => sample[side].target)
    const observedTrack = observedSamples.filter((sample) => sample[side]?.active).map((sample) => sample[side].target)
    if (!expectedTrack.length && !observedTrack.length) continue
    if (expectedTrack.length !== observedTrack.length || !observedTrack.length) {
      scores.push(0)
      continue
    }
    const expectedOrigin = expectedTrack[0]
    const observedOrigin = observedTrack[0]
    scores.push(
      average(
        expectedTrack.map((point, index) => {
          const expectedDelta = point.map((value, axis) => value - expectedOrigin[axis])
          const observedDelta = observedTrack[index].map((value, axis) => value - observedOrigin[axis])
          return distanceScore(expectedDelta, observedDelta, 0.3)
        }),
      ),
    )
  }
  return average(scores.length ? scores : [100])
}

function durationScore(expected, observed) {
  if (!Number.isFinite(observed) || observed <= 0) return 0
  return Math.max(0, 100 * (1 - Math.abs(expected - observed) / Math.max(expected, 0.001)))
}

function wrapAngle(value) {
  return Math.atan2(Math.sin(value), Math.cos(value))
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)
}
