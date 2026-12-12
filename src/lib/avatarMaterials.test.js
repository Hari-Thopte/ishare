import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { configureAvatarRenderer, prepareAvatarMaterial } from './avatarMaterials.js'

describe('avatar color and material setup', () => {
  it('keeps GLB color textures in sRGB and improves texture clarity', () => {
    const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 })
    material.map = new THREE.Texture()
    material.normalMap = new THREE.Texture()

    prepareAvatarMaterial(material, 16)

    expect(material.map.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(material.map.anisotropy).toBe(8)
    expect(material.normalMap.colorSpace).not.toBe(THREE.SRGBColorSpace)
    expect(material.envMapIntensity).toBe(0.42)
  })

  it('uses consistent sRGB output and filmic tone mapping', () => {
    const renderer = {
      outputColorSpace: '',
      toneMapping: 0,
      toneMappingExposure: 0,
      shadowMap: { enabled: false, type: 0 },
    }

    configureAvatarRenderer(renderer)

    expect(renderer.outputColorSpace).toBe(THREE.SRGBColorSpace)
    expect(renderer.toneMapping).toBe(THREE.ACESFilmicToneMapping)
    expect(renderer.toneMappingExposure).toBe(0.72)
    expect(renderer.shadowMap.enabled).toBe(true)
  })
})
