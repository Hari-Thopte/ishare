import { describe, expect, it } from 'vitest'
import { getRigPose, getSignerCamera, signPlaybackSpeeds } from './signRig.js'
import { signVisuals } from './signVisuals.js'

/** Reads the rig pose of a sign that is known to exist. */
const rigPose = (/** @type {Parameters<typeof getRigPose>} */ ...args) =>
  /** @type {NonNullable<ReturnType<typeof getRigPose>>} */ (getRigPose(...args))

describe('rigged signer poses', () => {
  it('offers the required study playback speeds', () => {
    expect(signPlaybackSpeeds).toEqual([0.25, 0.5, 1, 1.5])
  })

  it('provides finite arm, wrist, and finger targets for every taught sign', () => {
    for (const [term, sign] of Object.entries(signVisuals)) {
      const pose = rigPose({ ...sign, term }, 0.37)
      expect(pose.right.target, `${term} needs a dominant-hand target`).toHaveLength(3)
      expect(pose.right.target.every(Number.isFinite)).toBe(true)
      expect(pose.right.rotation.every(Number.isFinite)).toBe(true)
      expect(pose.right.shape).toBe(sign.handShape)
      expect(pose.left.active).toBe(Boolean(sign.supportHandShape))
      expect(pose.left.target.every(Number.isFinite)).toBe(true)
    }
  })

  it('moves directional signs while keeping still number signs stable', () => {
    const hello = { ...signVisuals.Hello, term: 'Hello' }
    const one = { ...signVisuals.One, term: 'One' }

    expect(rigPose(hello, 0.25).right.target).not.toEqual(rigPose(hello, 0.5).right.target)
    expect(rigPose(one, 0.25).right.target).toEqual(rigPose(one, 0.75).right.target)
  })

  it('keeps the entire Food sign between the upper chest and lips', () => {
    const food = { ...signVisuals.Food, term: 'Food' }
    const start = rigPose(food, 0)
    const contact = rigPose(food, 0.55)

    expect(contact.right.target[1]).toBeGreaterThan(1.5)
    expect(contact.right.target[2]).toBeGreaterThan(0.35)
    expect(start.right.target[1]).toBeGreaterThanOrEqual(1.35)
    expect(contact.right.target[1] - start.right.target[1]).toBeGreaterThan(0.15)
    expect(contact.right.target[1] - start.right.target[1]).toBeLessThan(0.2)
  })

  it('frames the shared GLB camera around the face, hands, and upper body', () => {
    const full = getSignerCamera(false)
    const compact = getSignerCamera(true)

    expect(full.target[1]).toBeGreaterThan(1.3)
    expect(full.position[1]).toBe(full.target[1])
    expect(full.position[2]).toBeLessThan(3.5)
    expect(compact.target[1]).toBeGreaterThan(1.2)
    expect(compact.target[1]).toBeLessThan(full.target[1])
    expect(compact.position[2]).toBeLessThan(full.position[2])
  })
})
