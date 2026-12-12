import { getISLGesture, handShapePresets } from '../data/islGestures.js'

export function sampleISLGesture(gestureOrTerm, phase = 0) {
  const gesture = typeof gestureOrTerm === 'string' ? getISLGesture(gestureOrTerm) : gestureOrTerm
  if (!gesture) return null
  const normalizedPhase = Math.max(0, Math.min(1, phase))
  return {
    signId: gesture.signId,
    meaning: gesture.meaning,
    phase: normalizedPhase,
    allowHandContact: Boolean(gesture.movement.allowHandContact),
    right: sampleHand(gesture.hands.right, normalizedPhase),
    left: sampleHand(gesture.hands.left, normalizedPhase),
    head: sampleFace(gesture.facialExpression, normalizedPhase),
    shoulders: shoulderPose(gesture, normalizedPhase),
  }
}

export function compileISLSequence(terms, { transitionSeconds = 0.32 } = {}) {
  let cursor = 0
  const items = terms.map((term, index) => {
    const gesture = getISLGesture(term)
    if (!gesture) throw new Error(`No ISL gesture data exists for “${term}”.`)
    const transition = index === 0 ? 0 : Math.min(transitionSeconds, gesture.transitionSeconds)
    const item = {
      index,
      term,
      gesture,
      startsAt: cursor,
      transitionSeconds: transition,
      durationSeconds: gesture.durationSeconds,
    }
    cursor += gesture.durationSeconds
    return item
  })
  return { items, durationSeconds: cursor, language: 'ISL' }
}

export function blendGestureSamples(from, to, amount) {
  if (!from) return to
  if (!to) return from
  const alpha = smootherstep(Math.max(0, Math.min(1, amount)))
  return {
    signId: to.signId,
    meaning: to.meaning,
    phase: (from.phase || 0) + ((to.phase || 0) - (from.phase || 0)) * alpha,
    allowHandContact: alpha < 0.5 ? from.allowHandContact : to.allowHandContact,
    right: blendHand(from.right, to.right, alpha),
    left: blendHand(from.left, to.left, alpha),
    head: blendObject(from.head, to.head, alpha),
    shoulders: blendObject(from.shoulders, to.shoulders, alpha),
  }
}

function sampleHand(hand, phase) {
  const keyframes = hand.keyframes
  const foundIndex = keyframes.findIndex((frame) => frame.time >= phase)
  const upperIndex = foundIndex < 0 ? keyframes.length - 1 : Math.max(1, foundIndex)
  const upper = keyframes[upperIndex]
  const lower = keyframes[upperIndex - 1]
  const span = Math.max(0.0001, upper.time - lower.time)
  const alpha = smootherstep((phase - lower.time) / span)
  return {
    active: hand.active,
    shape: hand.shape,
    fingers: blendObject(
      lower.fingerConfiguration || hand.fingerConfiguration || handShapePresets.relaxed,
      upper.fingerConfiguration || hand.fingerConfiguration || handShapePresets.relaxed,
      alpha,
    ),
    splay: blendObject(lower.fingerSplay || hand.fingerSplay || {}, upper.fingerSplay || hand.fingerSplay || {}, alpha),
    fingerJoints: interpolateFingerJoints(
      lower.fingerJoints || hand.fingerJoints || {},
      upper.fingerJoints || hand.fingerJoints || {},
      alpha,
    ),
    target: interpolateArray(lower.position, upper.position, alpha),
    rotation: interpolateArray(lower.rotation, upper.rotation, alpha),
    palmOrientation: interpolateArray(lower.rotation, upper.rotation, alpha),
    elbowHint: interpolateArray(lower.elbowHint || hand.armPosition.elbowHint, upper.elbowHint || hand.armPosition.elbowHint, alpha),
  }
}

function sampleFace(expression, phase) {
  const pulse = Math.sin(phase * Math.PI * 2)
  if (expression === 'question') return { nod: pulse * 0.035, tilt: pulse * 0.025, expression }
  if (expression === 'urgent') return { nod: pulse * 0.055, tilt: 0, expression }
  if (expression === 'discomfort') return { nod: -0.025, tilt: 0.035, expression }
  return { nod: 0, tilt: 0, expression: 'neutral' }
}

function shoulderPose(gesture, phase) {
  const pulse = Math.sin(phase * Math.PI * 2)
  const bilateral = gesture.handUsage === 'two-handed'
  return {
    rightLift: gesture.location === 'raised' || gesture.location === 'temple' ? 0.08 : 0.025,
    leftLift: bilateral ? 0.025 + pulse * 0.008 : 0,
  }
}

function blendHand(from, to, alpha) {
  return {
    active: alpha < 0.5 ? from.active : to.active,
    shape: alpha < 0.5 ? from.shape : to.shape,
    fingers: blendObject(from.fingers, to.fingers, alpha),
    splay: blendObject(from.splay || {}, to.splay || {}, alpha),
    fingerJoints: interpolateFingerJoints(from.fingerJoints || {}, to.fingerJoints || {}, alpha),
    target: interpolateArray(from.target, to.target, alpha),
    rotation: interpolateArray(from.rotation, to.rotation, alpha),
    palmOrientation: interpolateArray(from.palmOrientation || from.rotation, to.palmOrientation || to.rotation, alpha),
    elbowHint: interpolateArray(from.elbowHint, to.elbowHint, alpha),
  }
}

function interpolateFingerJoints(from, to, alpha) {
  return Object.fromEntries(
    Object.keys({ ...from, ...to }).map((finger) => {
      const fromSegments = from[finger] || []
      const toSegments = to[finger] || []
      const segmentCount = Math.max(fromSegments.length, toSegments.length)
      return [
        finger,
        Array.from({ length: segmentCount }, (_, index) =>
          blendObject(fromSegments[index] || { flexion: 0, abduction: 0, twist: 0 }, toSegments[index] || {}, alpha),
        ),
      ]
    }),
  )
}

function blendObject(from, to, alpha) {
  return Object.fromEntries(
    Object.keys({ ...from, ...to }).map((key) => [
      key,
      typeof to[key] === 'number' ? (from[key] || 0) + (to[key] - (from[key] || 0)) * alpha : to[key],
    ]),
  )
}

function interpolateArray(from, to, alpha) {
  return from.map((value, index) => value + (to[index] - value) * alpha)
}

function smootherstep(value) {
  const x = Math.max(0, Math.min(1, value))
  return x * x * x * (x * (x * 6 - 15) + 10)
}
