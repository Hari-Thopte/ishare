import { describe, expect, it } from 'vitest'
import { getHandGate, MAX_DETECTABLE_HANDS } from './handGate.js'

describe('recording hand gate', () => {
  it('blocks recording when no hand is visible', () => {
    expect(getHandGate(0)).toMatchObject({ ready: false, reason: 'missing' })
  })

  it.each([1, 2])('allows recording with %i visible hand(s)', (count) => {
    expect(getHandGate(count)).toMatchObject({ ready: true, reason: 'ready' })
  })

  it.each([3, MAX_DETECTABLE_HANDS])('warns and blocks recording with %i visible hands', (count) => {
    expect(getHandGate(count)).toMatchObject({ ready: false, reason: 'too-many' })
  })
})
