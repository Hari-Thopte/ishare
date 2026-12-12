import { sampleISLGesture } from '../lib/islGestureEngine.js'
import { handShapePresets } from './islGestures.js'

export const signPlaybackSpeeds = Object.freeze([0.25, 0.5, 1, 1.5])

export function getSignerCamera(compact = false) {
  return {
    position: [0, compact ? 1.31 : 1.38, compact ? 2.8 : 3.1],
    target: [0, compact ? 1.31 : 1.38, 0],
    fov: compact ? 28 : 27,
  }
}

// Kept as a compatibility export for callers that consume the earlier shape.
export const fingerCurls = handShapePresets

export function getRigPose(sign, phase = 0) {
  return sampleISLGesture(sign.term, phase)
}
