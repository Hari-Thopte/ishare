import { bundledSignTemplates } from '../../data/bundledSignTemplates.js'

export const handConnections = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
]

export const poseConnections = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
]

export const templateKey = 'ishare_sign_templates_v2'
export const maxReferences = 3
export const holisticModel =
  'https://storage.googleapis.com/mediapipe-models/holistic_landmarker/holistic_landmarker/float16/1/holistic_landmarker.task'

export function loadTemplates() {
  try {
    const current = JSON.parse(localStorage.getItem(templateKey) || '{}')
    const legacy = JSON.parse(localStorage.getItem('ishare_sign_templates_v1') || '{}')
    const saved = Object.keys(current).length ? current : legacy
    const source = { ...bundledSignTemplates, ...saved }
    return Object.fromEntries(
      Object.entries(source).map(([term, value]) => {
        if (!Array.isArray(value) || !value.length) return [term, []]
        const isLegacySequence = value[0]?.hands
        return [term, isLegacySequence ? [value] : value.slice(-maxReferences)]
      }),
    )
  } catch {
    return bundledSignTemplates || {}
  }
}

export function drawLandmarks(canvas, allHands, pose) {
  const context = canvas.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.lineWidth = Math.max(2, canvas.width / 450)
  context.lineCap = 'round'
  allHands.forEach((points) => {
    context.strokeStyle = '#d7f56b'
    handConnections.forEach(([start, end]) => {
      context.beginPath()
      context.moveTo(points[start].x * canvas.width, points[start].y * canvas.height)
      context.lineTo(points[end].x * canvas.width, points[end].y * canvas.height)
      context.stroke()
    })
    points.forEach((point, index) => {
      context.beginPath()
      context.fillStyle = index === 0 ? '#ff765f' : '#f8f8f2'
      context.arc(point.x * canvas.width, point.y * canvas.height, index === 0 ? 7 : 4.5, 0, Math.PI * 2)
      context.fill()
    })
  })
  if (pose?.length) {
    context.strokeStyle = 'rgba(188, 214, 238, .7)'
    poseConnections.forEach(([start, end]) => {
      if (!pose[start] || !pose[end]) return
      context.beginPath()
      context.moveTo(pose[start].x * canvas.width, pose[start].y * canvas.height)
      context.lineTo(pose[end].x * canvas.width, pose[end].y * canvas.height)
      context.stroke()
    })
  }
}

export function estimateBrightness(video, canvasRef) {
  if (!canvasRef.current) canvasRef.current = document.createElement('canvas')
  const canvas = canvasRef.current
  canvas.width = 24
  canvas.height = 14
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return 128
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  let total = 0
  for (let index = 0; index < pixels.length; index += 4)
    total += pixels[index] * 0.2126 + pixels[index + 1] * 0.7152 + pixels[index + 2] * 0.0722
  return total / (pixels.length / 4)
}
