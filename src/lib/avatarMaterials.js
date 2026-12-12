import * as THREE from 'three'

const colorTextureKeys = ['map', 'emissiveMap', 'sheenColorMap', 'specularColorMap']
const allTextureKeys = [...colorTextureKeys, 'alphaMap', 'aoMap', 'bumpMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap']

export function configureAvatarRenderer(renderer, { shadows = true } = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.72
  renderer.shadowMap.enabled = shadows
  renderer.shadowMap.type = THREE.PCFShadowMap
}

export function prepareAvatarMaterial(material, maxAnisotropy = 4) {
  if (!material) return material

  for (const key of colorTextureKeys) {
    const texture = material[key]
    if (!texture) continue
    texture.colorSpace = THREE.SRGBColorSpace
  }

  for (const key of allTextureKeys) {
    const texture = material[key]
    if (!texture) continue
    texture.anisotropy = Math.max(1, Math.min(8, maxAnisotropy))
    texture.needsUpdate = true
  }

  if ('envMapIntensity' in material) material.envMapIntensity = 0.42
  if (Number.isFinite(material.roughness)) material.roughness = THREE.MathUtils.clamp(material.roughness, 0.28, 1)
  if (Number.isFinite(material.metalness)) material.metalness = THREE.MathUtils.clamp(material.metalness, 0, 1)
  if (material.transparent) material.depthWrite = false
  material.needsUpdate = true
  return material
}
