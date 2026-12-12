// Non-Manual Marker (NMM) facial expression detection for Indian Sign Language
// Landmarks based on MediaPipe Face Mesh indices:
// 10: Forehead top, 152: Chin bottom
// 105: Left eyebrow mid, 159: Left eye top
// 334: Right eyebrow mid, 386: Right eye top
// 107: Left eyebrow inner edge, 336: Right eyebrow inner edge

export function analyzeFacialExpressions(facePoints) {
  if (!Array.isArray(facePoints) || facePoints.length < 15) {
    return {
      available: false,
      eyebrowsRaised: false,
      eyebrowsFurrowed: false,
      headTilted: false,
      elevationRatio: 0,
      furrowRatio: 0,
      feedback: 'Face not clearly visible for expression tracking.',
    }
  }

  // Points can be either 2D/3D objects {x, y, z} or arrays [x, y, z]
  const getPoint = (idx) => {
    const pt = facePoints[idx]
    if (!pt) return null
    if (Array.isArray(pt)) return { x: pt[0], y: pt[1], z: pt[2] || 0 }
    return pt
  }

  // In compact landmark frame, we may have selected points or full mesh
  // If compact indices [10, 13, 14, 61, 152, 234, 291, 454] were used:
  // We can measure facial height and mouth openness
  const pTop = getPoint(10) || getPoint(0)
  const pBottom = getPoint(152) || getPoint(4) || getPoint(1)

  if (!pTop || !pBottom) {
    return {
      available: false,
      eyebrowsRaised: false,
      eyebrowsFurrowed: false,
      headTilted: false,
      elevationRatio: 0,
      furrowRatio: 0,
      feedback: 'Keep your face oriented toward the camera.',
    }
  }

  const faceHeight = Math.hypot(pTop.x - pBottom.x, pTop.y - pBottom.y) || 1

  // Full face mesh points for eyebrows:
  const leftBrow = getPoint(105)
  const leftEye = getPoint(159)
  const rightBrow = getPoint(334)
  const rightEye = getPoint(386)
  const innerLeftBrow = getPoint(107)
  const innerRightBrow = getPoint(336)

  let elevationRatio = 0.08
  let furrowRatio = 0.08
  let eyebrowsRaised = false
  let eyebrowsFurrowed = false

  if (leftBrow && leftEye && rightBrow && rightEye) {
    // In screen coordinates, y increases downward: eye.y - brow.y is positive
    const leftDist = (leftEye.y - leftBrow.y) / faceHeight
    const rightDist = (rightEye.y - rightBrow.y) / faceHeight
    elevationRatio = (leftDist + rightDist) / 2
    eyebrowsRaised = elevationRatio > 0.095
  }

  if (innerLeftBrow && innerRightBrow) {
    const innerDist = Math.hypot(innerLeftBrow.x - innerRightBrow.x, innerLeftBrow.y - innerRightBrow.y)
    furrowRatio = innerDist / faceHeight
    eyebrowsFurrowed = furrowRatio < 0.065
  }

  let feedback = 'Neutral facial expression'
  if (eyebrowsRaised) {
    feedback = 'Eyebrows raised (appropriate for Yes/No questions)'
  } else if (eyebrowsFurrowed) {
    feedback = 'Eyebrows furrowed (appropriate for Wh- questions: What/Where/Who)'
  }

  return {
    available: true,
    eyebrowsRaised,
    eyebrowsFurrowed,
    elevationRatio,
    furrowRatio,
    feedback,
  }
}
