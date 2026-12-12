// @ts-nocheck
import { getISLReference } from './islReferences.js'

const locationTargets = {
  center: [-0.08, 1.28, 0.3],
  raised: [-0.27, 1.7, 0.2],
  'face-side': [-0.32, 1.6, 0.22],
  mouth: [-0.12, 1.52, 0.38],
  temple: [-0.23, 1.71, 0.2],
  chin: [-0.08, 1.43, 0.31],
  stacked: [-0.04, 1.26, 0.32],
  apart: [-0.38, 1.3, 0.26],
  chest: [-0.07, 1.31, 0.3],
  body: [-0.08, 1.08, 0.28],
}

export const handShapePresets = {
  open: { thumb: 0.08, index: 0.04, middle: 0.04, ring: 0.06, pinky: 0.08 },
  flat: { thumb: 0.22, index: 0.08, middle: 0.08, ring: 0.1, pinky: 0.12 },
  point: { thumb: 0.55, index: 0.02, middle: 1.12, ring: 1.18, pinky: 1.2 },
  two: { thumb: 0.5, index: 0.02, middle: 0.02, ring: 1.16, pinky: 1.2 },
  pinch: { thumb: 0.68, index: 0.72, middle: 1.05, ring: 1.12, pinky: 1.16 },
  gathered: { thumb: 0.58, index: 0.4, middle: 0.42, ring: 0.46, pinky: 0.5 },
  thumb: { thumb: 0.04, index: 1.15, middle: 1.2, ring: 1.22, pinky: 1.22 },
  fist: { thumb: 0.72, index: 1.25, middle: 1.28, ring: 1.3, pinky: 1.3 },
  relaxed: { thumb: 0.28, index: 0.32, middle: 0.35, ring: 0.38, pinky: 0.42 },
}

export const handSplayPresets = {
  gathered: { thumb: 0.7, index: 0.24, middle: 0.08, ring: -0.1, pinky: -0.26 },
}

export const fingerNames = Object.freeze(['thumb', 'index', 'middle', 'ring', 'pinky'])

export const handJointPresets = Object.freeze(
  Object.fromEntries(
    Object.keys(handShapePresets).map((shape) => [shape, createFingerJoints(handShapePresets[shape], handSplayPresets[shape])]),
  ),
)

const rawGestures = {
  Hello: definition('open', 'face-side', 'wave', 'wave', 'Open palm beside the face · wave side to side', {
    wrist: [0.05, -0.12, 0],
    repetitions: 2,
  }),
  'Good morning': definition('gathered', 'raised', 'lift', 'lift', 'Rounded handshape held up · lift as shown', {
    wrist: [-0.08, 0.12, -0.08],
  }),
  'Thank you': definition('flat', 'mouth', 'outward', 'move out', 'Open hand begins near the chin · move outward', {
    wrist: [0.05, -0.28, -0.08],
  }),
  Goodbye: definition('open', 'face-side', 'wave', 'wave', 'Open palm beside the face · wave side to side', {
    wrist: [0.05, -0.12, 0],
    repetitions: 2,
  }),
  How: definition('open', 'center', 'turn', 'question', 'Question handshape at center · use the official reference for exact orientation', {
    supportShape: 'open',
    wrist: [0, 0.3, 0],
    facial: 'question',
  }),
  You: definition('point', 'center', 'outward', 'point outward', 'Index toward the conversation partner · keep the movement controlled', {
    wrist: [0, -0.18, -0.1],
  }),
  Great: definition(
    'thumb',
    'center',
    'lift',
    'positive lift',
    'Positive handshape at center · confirm the exact ISL movement in the official reference',
    {
      wrist: [-0.12, 0, 0.08],
    },
  ),
  Night: definition(
    'flat',
    'stacked',
    'tap-down',
    'night',
    'Two-hand nighttime concept · confirm handshape and orientation in the official reference',
    {
      supportShape: 'flat',
      supportMotion: 'still',
      wrist: [0.12, 0.18, -0.08],
    },
  ),
  Water: definition('fist', 'mouth', 'tap', 'repeat', 'Curved hand near the mouth · repeat the shown motion', { repetitions: 2 }),
  Food: definition('gathered', 'mouth', 'to-mouth', 'to mouth', 'Gathered fingertips point upward · lift to the lips and briefly hold', {
    wrist: [0.08, -0.55, -0.9],
  }),
  Help: definition('thumb', 'stacked', 'lift-together', 'lift together', 'Dominant hand over an open support hand · lift together', {
    supportShape: 'open',
    wrist: [-0.08, 0, 0],
  }),
  Please: definition('flat', 'center', 'press', 'bring together', 'Bring both palms together · follow the video movement', {
    supportShape: 'flat',
    wrist: [0, 0.42, 0],
  }),
  Mother: definition('flat', 'temple', 'tap', 'near temple', 'Handshape beside the head · repeat as demonstrated', { repetitions: 2 }),
  Father: definition('point', 'temple', 'tap', 'near face', 'Kinship handshape beside the face · copy the official lesson', {
    repetitions: 2,
  }),
  Friend: definition('gathered', 'center', 'link', 'link', 'Link both hands · repeat with the demonstrated orientation', {
    supportShape: 'gathered',
    repetitions: 2,
  }),
  Teacher: definition('gathered', 'apart', 'two-out', 'move both', 'Use both hands together · move outward as demonstrated', {
    supportShape: 'gathered',
  }),
  One: definition('point', 'center', 'still', 'hold', 'One-hand number shape · hold steady'),
  Two: definition('two', 'center', 'still', 'hold', 'Two-finger number shape · hold steady'),
  Five: definition('open', 'center', 'still', 'hold', 'Open five-finger handshape · hold steady'),
  Ten: definition('pinch', 'center', 'still', 'hold', 'One-hand number shape · match the exact fingers in the video'),
  Doctor: definition('flat', 'chest', 'tap', 'at chest', 'Hand at the upper chest · repeat the demonstrated movement', { repetitions: 2 }),
  Pain: definition('point', 'body', 'to-body', 'indicate area', 'Direct the hand toward the affected area · show discomfort', {
    facial: 'discomfort',
  }),
  Medicine: definition('pinch', 'center', 'turn', 'turn', 'Small gathered handshape · turn as demonstrated', { repetitions: 2 }),
  Emergency: definition('gathered', 'stacked', 'tap-down', 'repeat', 'Dominant hand above an open support hand · repeat urgently', {
    supportShape: 'open',
    supportMotion: 'still',
    repetitions: 2,
    tempo: 1.15,
    facial: 'urgent',
  }),
  What: definition('open', 'center', 'turn', 'turn palm', 'Open palm facing up · turn as demonstrated', { facial: 'question' }),
  Where: definition('open', 'apart', 'alternate', 'alternate', 'Open hands apart · alternate the demonstrated movement', {
    supportShape: 'open',
    repetitions: 2,
    facial: 'question',
  }),
  Who: definition('point', 'chin', 'tap', 'near chin', 'Finger near the chin · repeat the demonstrated movement', {
    repetitions: 2,
    facial: 'question',
  }),
  Why: definition('open', 'face-side', 'turn', 'question', 'Question expression with an open hand · follow the video', {
    facial: 'question',
  }),
}

export const islGestureDatabase = Object.freeze(
  Object.fromEntries(Object.entries(rawGestures).map(([meaning, definitionValue]) => [meaning, compileGesture(meaning, definitionValue)])),
)

export function getISLGesture(term) {
  return islGestureDatabase[term] || null
}

function definition(handShape, location, motion, motionLabel, cue, options = {}) {
  return {
    handShape,
    location,
    motion,
    motionLabel,
    cue,
    supportShape: options.supportShape || '',
    supportMotion: options.supportMotion || motion,
    wrist: options.wrist || [0, 0, 0],
    repetitions: options.repetitions || 1,
    tempo: options.tempo || 1,
    facial: options.facial || 'neutral',
  }
}

function compileGesture(meaning, value) {
  const reference = getISLReference(meaning)
  const rightBase = [...locationTargets[value.location]]
  const leftBase = mirror(rightBase)
  if (value.location === 'stacked') leftBase[1] -= 0.12
  const right = buildHand('right', value.handShape, rightBase, value.wrist, value.motion, value.repetitions)
  const left = value.supportShape
    ? buildHand('left', value.supportShape, leftBase, mirrorRotation(value.wrist), value.supportMotion, value.repetitions)
    : buildHand('left', 'relaxed', [0.29, 1.02, 0.06], [0, 0, 0], 'still', 1, false)

  return Object.freeze({
    signId: slugify(meaning),
    meaning,
    language: 'ISL',
    handUsage: value.supportShape ? 'two-handed' : 'one-handed',
    dominantHand: 'right',
    location: value.location,
    hands: { right, left },
    movement: {
      type: value.motion,
      repetitions: value.repetitions,
      direction: movementDirection(value.motion),
      easing: 'smootherstep',
      pathKind: 'multi-keyframe',
      allowHandContact: ['press', 'link', 'lift-together', 'tap-down'].includes(value.motion),
      coordination: value.supportShape
        ? value.supportMotion === value.motion
          ? 'simultaneous'
          : 'dominant-over-static-support'
        : 'dominant-only',
    },
    durationSeconds: Math.round((2.2 / value.tempo) * 100) / 100,
    transitionSeconds: 0.32,
    facialExpression: value.facial,
    bodyPosture: 'upright-front-facing',
    reference,
    visual: { motionLabel: value.motionLabel, cue: value.cue },
    validation: {
      referenceSource: reference.sourceName,
      educatorReviewStatus: reference.educatorReviewStatus,
      benchmarkAccuracy: null,
    },
  })
}

function buildHand(side, shape, base, wrist, motion, repetitions, active = true) {
  const fingerConfiguration = { ...handShapePresets[shape] }
  const fingerSplay = { ...(handSplayPresets[shape] || {}) }
  const fingerJoints = cloneFingerJoints(handJointPresets[shape])
  const keyframes = createTrajectory(base, wrist, motion, side, repetitions).map(({ fingerScale = 1, ...frame }) => {
    const frameFingers = scaleFingerConfiguration(fingerConfiguration, fingerScale)
    return {
      ...frame,
      fingerConfiguration: frameFingers,
      fingerSplay: { ...fingerSplay },
      fingerJoints: createFingerJoints(frameFingers, fingerSplay),
    }
  })
  return Object.freeze({
    active,
    side,
    shape,
    movementType: motion,
    fingerConfiguration,
    fingerSplay,
    fingerJoints,
    palmOrientation: [...wrist],
    wristRotation: [...wrist],
    armPosition: { elbowHint: elbowHintFor(side, base) },
    keyframes,
  })
}

function createTrajectory(base, wrist, motion, side, repetitions) {
  const direction = side === 'left' ? -1 : 1
  const key = (time, offset = [0, 0, 0], rotation = [0, 0, 0], pose = {}) => {
    const position = base.map((value, index) => value + offset[index])
    return {
      time,
      position,
      rotation: wrist.map((value, index) => value + rotation[index] * direction),
      elbowHint: elbowHintFor(side, position),
      fingerScale: pose.fingerScale ?? 1,
      ...pose,
    }
  }
  const repeat = Math.max(1, repetitions)

  if (motion === 'still') return [key(0), key(1)]
  if (motion === 'wave')
    return [
      key(0, [-0.06 * direction, 0, 0], [0, 0, -0.28]),
      key(0.25, [0.06 * direction, 0, 0], [0, 0, 0.28]),
      key(0.5, [-0.06 * direction, 0, 0], [0, 0, -0.28]),
      key(0.75, [0.06 * direction, 0, 0], [0, 0, 0.28]),
      key(1, [-0.06 * direction, 0, 0], [0, 0, -0.28]),
    ]
  if (motion === 'lift' || motion === 'lift-together') return [key(0, [0, -0.16, 0]), key(0.28), key(0.72), key(1, [0, -0.16, 0])]
  if (motion === 'outward' || motion === 'two-out')
    return [key(0, [0.12 * direction, -0.04, -0.2]), key(0.35), key(0.72), key(1, [0.12 * direction, -0.04, -0.2])]
  if (motion === 'to-mouth')
    return [
      key(0, [0.04 * direction, -0.16, -0.07], [0, 0, 0], { fingerScale: 0.88 }),
      key(0.24, [0.02 * direction, -0.08, -0.035], [0, 0, 0], { fingerScale: 0.95 }),
      key(0.46, [0, 0, 0], [0, 0, 0], { fingerScale: 1 }),
      key(0.74, [0, 0, 0], [0, 0, 0], { fingerScale: 1 }),
      key(1, [0.04 * direction, -0.16, -0.07], [0, 0, 0], { fingerScale: 0.88 }),
    ]
  if (motion === 'to-body') return [key(0, [0.13 * direction, -0.1, -0.2]), key(0.32), key(0.68), key(1, [0.13 * direction, -0.1, -0.2])]
  if (motion === 'press' || motion === 'link')
    return [key(0, [0.14 * direction, 0, 0]), key(0.32), key(0.68), key(1, [0.14 * direction, 0, 0])]
  if (motion === 'turn')
    return [key(0, [0, 0, 0], [0, -0.48, -0.12]), key(0.35, [0, 0, 0], [0, 0.48, 0.12]), key(0.7, [0, 0, 0], [0, -0.48, -0.12]), key(1)]
  if (motion === 'tap-down')
    return [key(0, [0, -0.08, 0]), key(0.28, [0, 0.04, 0]), key(0.52, [0, -0.08, 0]), key(0.78, [0, 0.04, 0]), key(1, [0, -0.08, 0])]
  if (motion === 'alternate') {
    const phase = side === 'left' ? -1 : 1
    return [
      key(0, [0, 0.08 * phase, 0]),
      key(0.25, [0, -0.08 * phase, 0]),
      key(0.5, [0, 0.08 * phase, 0]),
      key(0.75, [0, -0.08 * phase, 0]),
      key(1, [0, 0.08 * phase, 0]),
    ]
  }
  if (motion === 'tap') {
    const frames = [key(0)]
    for (let index = 0; index < repeat; index += 1) {
      const start = index / repeat
      frames.push(key(start + 0.24 / repeat, [0, 0.035, 0.035]), key(start + 0.5 / repeat), key(start + 0.82 / repeat, [0, 0.035, 0.035]))
    }
    frames.push(key(1))
    return frames.sort((a, b) => a.time - b.time)
  }
  return [key(0), key(1)]
}

function createFingerJoints(fingerConfiguration, fingerSplay = {}) {
  return Object.fromEntries(
    fingerNames.map((finger) => {
      const curl = fingerConfiguration?.[finger] || 0
      const flexionMultipliers = finger === 'thumb' ? [0.48, 0.76, 0.58] : [0.62, 0.82, 0.58]
      return [
        finger,
        flexionMultipliers.map((multiplier, index) => ({
          flexion: curl * multiplier,
          abduction: index === 0 ? fingerSplay?.[finger] || 0 : 0,
          twist: finger === 'thumb' ? curl * (index === 0 ? 0.18 : 0.08) : 0,
        })),
      ]
    }),
  )
}

function cloneFingerJoints(joints) {
  return Object.fromEntries(Object.entries(joints || {}).map(([finger, segments]) => [finger, segments.map((segment) => ({ ...segment }))]))
}

function scaleFingerConfiguration(configuration, scale) {
  return Object.fromEntries(Object.entries(configuration).map(([finger, curl]) => [finger, curl * scale]))
}

function elbowHintFor(side, handPosition) {
  const sideDirection = side === 'left' ? 1 : -1
  const lateralDistance = Math.max(0.4, Math.min(0.62, Math.abs(handPosition[0]) + 0.32))
  return [sideDirection * lateralDistance, Math.max(0.98, Math.min(1.58, handPosition[1] - 0.2)), Math.max(0.1, handPosition[2] - 0.1)]
}

function movementDirection(motion) {
  const directions = {
    wave: 'side-to-side',
    lift: 'upward',
    'lift-together': 'upward-together',
    outward: 'forward-outward',
    'two-out': 'outward-bilateral',
    tap: 'short-repeated-contact',
    'to-mouth': 'toward-mouth',
    'to-body': 'toward-body',
    press: 'hands-together',
    link: 'hands-linking',
    turn: 'wrist-rotation',
    'tap-down': 'downward-repeated',
    alternate: 'alternating-vertical',
    still: 'held',
  }
  return directions[motion] || 'custom'
}

function mirror(point) {
  return [-point[0], point[1], point[2]]
}

function mirrorRotation(rotation) {
  return [rotation[0], -rotation[1], -rotation[2]]
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
