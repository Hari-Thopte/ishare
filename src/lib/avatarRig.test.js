import { describe, expect, it } from 'vitest'
import { avatarBoneAliases, fingerRole, inspectAvatarCapabilities, mapAvatarRig } from './avatarRig.js'

function createCompleteScene() {
  const objects = new Map(Object.values(avatarBoneAliases).map(([primaryName]) => [primaryName, { isBone: true, name: primaryName }]))
  const meshes = [
    { isMesh: true, morphTargetDictionary: {} },
    { isMesh: true, morphTargetDictionary: {} },
  ]
  return {
    getObjectByName: (name) => objects.get(name),
    traverse: (callback) => meshes.forEach(callback),
  }
}

describe('avatar rig mapping', () => {
  it('maps the supplied-style rig including all finger joints', () => {
    const rig = mapAvatarRig(createCompleteScene())

    expect(rig.missing).toEqual([])
    expect(rig.capabilities.arms).toBe(true)
    expect(rig.capabilities.shoulders).toBe(true)
    expect(rig.capabilities.fullFingerRig).toBe(true)
    expect(rig.capabilities.fingerBones).toBe(30)
  })

  it('reports absent face morphs and embedded clips without confusing them with bone support', () => {
    const report = inspectAvatarCapabilities(createCompleteScene())

    expect(report).toMatchObject({
      meshCount: 2,
      morphTargetCount: 0,
      facialRig: false,
      animationClipCount: 0,
      fullFingerRig: true,
    })
  })

  it('generates the normalized role used by finger animation', () => {
    expect(fingerRole('left', 'Index', 2)).toBe('leftIndex2')
    expect(fingerRole('right', 'Pinky', 3)).toBe('rightPinky3')
  })
})
