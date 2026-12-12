/**
 * Detects whether the current device is likely low-end or prefers reduced graphics,
 * and checks WebGL availability so 3D and MediaPipe pipelines can degrade gracefully.
 */

/**
 * @returns {boolean}
 */
export function isLowEndDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const reduceMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  const narrowViewport = Boolean(window.matchMedia?.('(max-width: 700px)')?.matches)
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4
  // @ts-expect-error deviceMemory is an experimental Navigator property
  const lowMemory = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory > 0 && navigator.deviceMemory <= 4
  return reduceMotion || narrowViewport || lowCores || lowMemory
}

/**
 * @returns {boolean}
 */
export function supportsWebGL() {
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
  } catch {
    return false
  }
}
