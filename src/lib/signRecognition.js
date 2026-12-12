const EPSILON = 1e-6

const distance2d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const round = (value) => Math.round(value * 100000) / 100000
const faceIndices = [10, 13, 14, 61, 152, 234, 291, 454]
const poseIndices = [0, 11, 12, 13, 14, 15, 16, 23, 24]

export function compactLandmarkFrame(result) {
  if (result.leftHandLandmarks || result.rightHandLandmarks) {
    const hands = [
      ...(result.leftHandLandmarks || []).map((landmarks) => compactHand('Left', landmarks)),
      ...(result.rightHandLandmarks || []).map((landmarks) => compactHand('Right', landmarks)),
    ]
    return {
      hands,
      face: compactSelectedPoints(result.faceLandmarks?.[0], faceIndices),
      pose: compactSelectedPoints(result.poseLandmarks?.[0], poseIndices),
    }
  }
  const handedness = result.handedness || result.handednesses || []
  const hands = (result.landmarks || []).map((landmarks, index) => ({
    label: handedness[index]?.[0]?.categoryName || `Hand ${index + 1}`,
    points: landmarks.map((point) => [round(point.x), round(point.y), round(point.z || 0)]),
  }))
  return { hands, face: [], pose: [] }
}

function compactHand(label, landmarks) {
  return { label, points: landmarks.map((point) => [round(point.x), round(point.y), round(point.z || 0)]) }
}

function compactSelectedPoints(points, indices) {
  if (!points?.length) return []
  return indices
    .map((index) => points[index])
    .filter(Boolean)
    .map((point) => [round(point.x), round(point.y), round(point.z || 0)])
}

export function validateSequence(sequence) {
  if (!Array.isArray(sequence) || sequence.length < 12) {
    return { valid: false, message: 'Not enough frames were captured. Record the full sign.' }
  }
  const visibleFrames = sequence.filter((frame) => frame.hands?.length).length
  const visibility = visibleFrames / sequence.length
  if (visibility < 0.7) {
    return { valid: false, message: 'Keep your hand visible for the full recording.' }
  }
  const handCounts = sequence.filter((frame) => frame.hands?.length).map((frame) => frame.hands.length)
  const expectedHands = mode(handCounts)
  return { valid: true, visibility, expectedHands }
}

export function resampleSequence(sequence, length = 30) {
  if (!sequence.length) return []
  if (sequence.length === 1) return Array.from({ length }, () => sequence[0])
  return Array.from({ length }, (_, index) => {
    const sourceIndex = Math.round((index / (length - 1)) * (sequence.length - 1))
    return sequence[sourceIndex]
  })
}

export function compareSignSequences(referenceInput, attemptInput) {
  const referenceQuality = validateSequence(referenceInput)
  const attemptQuality = validateSequence(attemptInput)
  if (!referenceQuality.valid || !attemptQuality.valid) {
    return {
      valid: false,
      score: 0,
      correct: false,
      message: attemptQuality.message || referenceQuality.message,
      feedback: [attemptQuality.message || referenceQuality.message],
    }
  }

  const alignment = alignSequences(referenceInput, attemptInput)
  const reference = alignment.map(([referenceFrame]) => referenceFrame)
  const attempt = alignment.map(([, attemptFrame]) => attemptFrame)
  const frameMetrics = alignment.map(([referenceFrame, attemptFrame]) => compareFrames(referenceFrame, attemptFrame))
  const shapeDistance = average(frameMetrics.map((item) => item.shape))
  const orientationDistance = average(frameMetrics.map((item) => item.orientation))
  const placementDistance = average(frameMetrics.map((item) => item.placement))
  const presenceMismatch = average(frameMetrics.map((item) => item.presence))
  const contextDistances = frameMetrics.map((item) => item.context).filter(Number.isFinite)
  const motionDistance = compareMotion(reference, attempt)

  const shape = similarity(shapeDistance, 4.2)
  const orientation = similarity(orientationDistance, 2.8)
  const placement = similarity(placementDistance, 4.2)
  const motion = similarity(motionDistance, 5.2)
  const context = contextDistances.length ? similarity(average(contextDistances), 3.8) : null
  let score =
    context === null
      ? Math.round(shape * 0.48 + orientation * 0.18 + motion * 0.22 + placement * 0.12)
      : Math.round(shape * 0.42 + orientation * 0.16 + motion * 0.2 + placement * 0.1 + context * 0.12)
  if (referenceQuality.expectedHands !== attemptQuality.expectedHands || presenceMismatch > 0.25) score = Math.min(score, 55)
  score = clamp(score, 0, 100)

  const feedback = []
  if (referenceQuality.expectedHands !== attemptQuality.expectedHands)
    feedback.push(`Use ${referenceQuality.expectedHands} hand${referenceQuality.expectedHands === 1 ? '' : 's'} for this reference.`)
  if (shape < 72) feedback.push('Match the finger positions and spacing more closely.')
  if (orientation < 68) feedback.push('Rotate your palm to the same angle as the reference.')
  if (motion < 68) feedback.push('Follow the same movement direction and distance.')
  if (placement < 62) feedback.push('Start and finish in the same part of the frame.')
  if (context !== null && context < 65) feedback.push('Match the upper-body placement and facial movement in the reference.')
  if (!feedback.length) feedback.push('Hand shape, movement, and body context closely match the saved reference.')

  return {
    valid: true,
    score,
    correct: score >= 72,
    message: score >= 72 ? 'Good match' : 'Try again',
    expectedHands: referenceQuality.expectedHands,
    breakdown: {
      shape: Math.round(shape),
      orientation: Math.round(orientation),
      motion: Math.round(motion),
      placement: Math.round(placement),
      ...(context !== null ? { context: Math.round(context) } : {}),
    },
    feedback,
  }
}

export function compareAgainstReferences(references, attempt) {
  const results = (references || []).map((reference) => compareSignSequences(reference, attempt)).filter((result) => result.valid)
  if (!results.length) return compareSignSequences([], attempt)
  const best = results.sort((a, b) => b.score - a.score)[0]
  return { ...best, referenceCount: results.length }
}

export function identifySignSequence(templates, attempt, { minScore = 72, minMargin = 4, maxCandidates = 3 } = {}) {
  const attemptQuality = validateSequence(attempt)
  if (!attemptQuality.valid) {
    return {
      valid: false,
      identified: false,
      score: 0,
      message: attemptQuality.message,
      candidates: [],
      feedback: [attemptQuality.message],
    }
  }

  const candidates = Object.entries(templates || {})
    .map(([label, storedReferences]) => {
      const references = Array.isArray(storedReferences) ? storedReferences.filter(Array.isArray) : []
      if (!references.length) return null
      const result = compareAgainstReferences(references, attempt)
      return result.valid ? { label, ...result } : null
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))

  if (!candidates.length) {
    const message = 'Teach the recognizer at least one sign before using automatic identification.'
    return { valid: false, identified: false, score: 0, message, candidates: [], feedback: [message] }
  }

  const best = candidates[0]
  const runnerUp = candidates[1]
  const margin = runnerUp ? best.score - runnerUp.score : best.score
  const ambiguous = best.score >= minScore && Boolean(runnerUp) && margin < minMargin
  const identified = best.score >= minScore && !ambiguous
  const message = identified
    ? `I think you are signing ${best.label}.`
    : ambiguous
      ? `This looks equally close to ${best.label} and ${runnerUp.label}.`
      : 'I do not recognize this sign yet. Try again or add a clearer reference.'

  return {
    valid: true,
    identified,
    ambiguous,
    label: identified ? best.label : null,
    bestMatch: best.label,
    score: best.score,
    margin,
    message,
    candidates: candidates.slice(0, Math.max(1, maxCandidates)).map(({ label, score, referenceCount }) => ({
      label,
      score,
      referenceCount,
    })),
    breakdown: best.breakdown,
    feedback: best.feedback,
  }
}

export function alignSequences(referenceInput, attemptInput, maxFrames = 45) {
  const reference = thinSequence(referenceInput, maxFrames)
  const attempt = thinSequence(attemptInput, maxFrames)
  if (!reference.length || !attempt.length) return []

  const rows = reference.length
  const columns = attempt.length
  const costs = Array.from({ length: rows + 1 }, () => Array(columns + 1).fill(Infinity))
  costs[0][0] = 0

  for (let row = 1; row <= rows; row += 1) {
    for (let column = 1; column <= columns; column += 1) {
      const metrics = compareFrames(reference[row - 1], attempt[column - 1])
      const localCost = metrics.shape * 0.65 + metrics.orientation * 0.2 + metrics.placement * 0.15 + metrics.presence
      costs[row][column] = localCost + Math.min(costs[row - 1][column], costs[row][column - 1], costs[row - 1][column - 1])
    }
  }

  const pairs = []
  let row = rows
  let column = columns
  while (row > 0 && column > 0) {
    pairs.push([reference[row - 1], attempt[column - 1]])
    const choices = [
      [costs[row - 1][column - 1], row - 1, column - 1],
      [costs[row - 1][column], row - 1, column],
      [costs[row][column - 1], row, column - 1],
    ].sort((a, b) => a[0] - b[0])
    ;[, row, column] = choices[0]
  }
  return pairs.reverse()
}

function thinSequence(sequence, maxFrames) {
  if (sequence.length <= maxFrames) return sequence
  return resampleSequence(sequence, maxFrames)
}

function compareFrames(referenceFrame, attemptFrame) {
  const referenceHands = prepareHands(referenceFrame)
  const attemptHands = prepareHands(attemptFrame)
  if (!referenceHands.length && !attemptHands.length)
    return { shape: 0, orientation: 0, placement: 0, presence: 0, context: compareContext(referenceFrame, attemptFrame) }
  if (!referenceHands.length || !attemptHands.length)
    return { shape: 0.8, orientation: 1, placement: 0.8, presence: 1, context: compareContext(referenceFrame, attemptFrame) }

  const pairs = pairHands(referenceHands, attemptHands)
  return {
    shape: average(pairs.map(([a, b]) => handShapeDistance(a.shape, b.shape))),
    orientation: average(pairs.map(([a, b]) => angleDistance(a.angle, b.angle) / Math.PI)),
    placement: average(pairs.map(([a, b]) => distance2d(a.wrist, b.wrist))),
    presence: Math.abs(referenceHands.length - attemptHands.length) / Math.max(referenceHands.length, attemptHands.length),
    context: compareContext(referenceFrame, attemptFrame),
  }
}

function compareContext(referenceFrame, attemptFrame) {
  const distances = []
  if (referenceFrame.pose?.length && attemptFrame.pose?.length)
    distances.push(normalizedPointDistance(referenceFrame.pose, attemptFrame.pose))
  if (referenceFrame.face?.length && attemptFrame.face?.length)
    distances.push(normalizedPointDistance(referenceFrame.face, attemptFrame.face))
  return distances.length ? average(distances) : null
}

function normalizedPointDistance(reference, attempt) {
  const normalize = (points) => {
    const center = points.reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1]], [0, 0]).map((value) => value / points.length)
    const scale = Math.max(bboxDiagonal(points), EPSILON)
    return points.map((point) => [(point[0] - center[0]) / scale, (point[1] - center[1]) / scale, (point[2] || 0) / scale])
  }
  return pointSetDistance(normalize(reference), normalize(attempt), false)
}

function prepareHands(frame) {
  return (frame.hands || [])
    .filter((hand) => hand.points?.length === 21)
    .map((hand) => {
      const wrist = hand.points[0]
      const middle = hand.points[9]
      const palmScale = Math.max(distance2d(wrist, middle), bboxDiagonal(hand.points) * 0.35, EPSILON)
      const angle = Math.atan2(middle[1] - wrist[1], middle[0] - wrist[0])
      const rotation = -Math.PI / 2 - angle
      const cos = Math.cos(rotation)
      const sin = Math.sin(rotation)
      const shape = hand.points.map((point) => {
        const x = (point[0] - wrist[0]) / palmScale
        const y = (point[1] - wrist[1]) / palmScale
        return [x * cos - y * sin, x * sin + y * cos, (point[2] - wrist[2]) / palmScale]
      })
      return { label: hand.label, wrist: [wrist[0], wrist[1]], angle, shape }
    })
    .sort((a, b) => a.wrist[0] - b.wrist[0])
}

function pairHands(reference, attempt) {
  if (reference.length === 1 || attempt.length === 1) return [[reference[0], attempt[0]]]
  const direct = handShapeDistance(reference[0].shape, attempt[0].shape) + handShapeDistance(reference[1].shape, attempt[1].shape)
  const crossed = handShapeDistance(reference[0].shape, attempt[1].shape) + handShapeDistance(reference[1].shape, attempt[0].shape)
  return direct <= crossed
    ? [
        [reference[0], attempt[0]],
        [reference[1], attempt[1]],
      ]
    : [
        [reference[0], attempt[1]],
        [reference[1], attempt[0]],
      ]
}

function handShapeDistance(reference, attempt) {
  const direct = pointSetDistance(reference, attempt, false)
  const mirrored = pointSetDistance(reference, attempt, true)
  return Math.min(direct, mirrored)
}

function pointSetDistance(reference, attempt, mirror) {
  let total = 0
  let count = 0
  for (let index = 0; index < Math.min(reference.length, attempt.length); index += 1) {
    const dx = reference[index][0] - attempt[index][0] * (mirror ? -1 : 1)
    const dy = reference[index][1] - attempt[index][1]
    const dz = (reference[index][2] - attempt[index][2]) * 0.35
    total += dx * dx + dy * dy + dz * dz
    count += 3
  }
  return Math.sqrt(total / Math.max(count, 1))
}

function compareMotion(reference, attempt) {
  const referenceTrack = wristTrack(reference)
  const attemptTrack = wristTrack(attempt)
  if (!referenceTrack.length || !attemptTrack.length) return 1
  const direct = trackDistance(referenceTrack, attemptTrack, false)
  const mirrored = trackDistance(referenceTrack, attemptTrack, true)
  return Math.min(direct, mirrored)
}

function wristTrack(sequence) {
  const track = []
  let last = null
  sequence.forEach((frame) => {
    const hands = prepareHands(frame)
    if (hands.length) last = hands[0].wrist
    if (last) track.push(last)
  })
  return track
}

function trackDistance(reference, attempt, mirror) {
  const referenceStart = reference[0]
  const attemptStart = attempt[0]
  let displacementError = 0
  for (let index = 0; index < Math.min(reference.length, attempt.length); index += 1) {
    const referenceDelta = [reference[index][0] - referenceStart[0], reference[index][1] - referenceStart[1]]
    const attemptDelta = [(attempt[index][0] - attemptStart[0]) * (mirror ? -1 : 1), attempt[index][1] - attemptStart[1]]
    displacementError += distance2d(referenceDelta, attemptDelta)
  }
  const pathDifference = Math.abs(pathLength(reference) - pathLength(attempt))
  return (displacementError / Math.max(reference.length, 1)) * 0.72 + pathDifference * 0.28
}

function pathLength(track) {
  let total = 0
  for (let index = 1; index < track.length; index += 1) total += distance2d(track[index], track[index - 1])
  return total
}

function bboxDiagonal(points) {
  const xs = points.map((point) => point[0])
  const ys = points.map((point) => point[1])
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
}

function angleDistance(a, b) {
  const difference = Math.abs(a - b) % (Math.PI * 2)
  return Math.min(difference, Math.PI * 2 - difference)
}

function similarity(distance, sensitivity) {
  return clamp(Math.exp(-distance * sensitivity) * 100, 0, 100)
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}

function mode(values) {
  const counts = new Map()
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1))
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 0
}
