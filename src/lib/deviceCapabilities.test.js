// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isLowEndDevice, supportsWebGL } from './deviceCapabilities.js'

describe('deviceCapabilities', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('detects low-end devices when hardwareConcurrency is <= 4', () => {
    vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(2)
    expect(isLowEndDevice()).toBe(true)
  })

  it('returns false for supportsWebGL when canvas context creation returns null', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(supportsWebGL()).toBe(false)
  })
})
