const sideAliases = (side) => ({
  [`${side.toLowerCase()}Shoulder`]: [`${side}Shoulder`, `mixamorig${side}Shoulder`],
  [`${side.toLowerCase()}Arm`]: [`${side}Arm`, `${side}UpperArm`, `mixamorig${side}Arm`],
  [`${side.toLowerCase()}ForeArm`]: [`${side}ForeArm`, `${side}LowerArm`, `mixamorig${side}ForeArm`],
  [`${side.toLowerCase()}Hand`]: [`${side}Hand`, `mixamorig${side}Hand`],
  ...Object.fromEntries(
    ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((finger) =>
      [1, 2, 3].map((segment) => [
        `${side.toLowerCase()}${finger}${segment}`,
        [`${side}Hand${finger}${segment}`, `${side}${finger}${segment}`, `mixamorig${side}Hand${finger}${segment}`],
      ]),
    ),
  ),
})

export const avatarBoneAliases = {
  hips: ['Hips', 'mixamorigHips'],
  spine: ['Spine', 'mixamorigSpine'],
  spine1: ['Spine1', 'mixamorigSpine1'],
  spine2: ['Spine2', 'Chest', 'mixamorigSpine2'],
  neck: ['Neck', 'mixamorigNeck'],
  head: ['Head', 'mixamorigHead'],
  ...sideAliases('Left'),
  ...sideAliases('Right'),
}

export const essentialRigRoles = [
  'hips',
  'spine2',
  'neck',
  'head',
  'leftShoulder',
  'leftArm',
  'leftForeArm',
  'leftHand',
  'rightShoulder',
  'rightArm',
  'rightForeArm',
  'rightHand',
]

export function mapAvatarRig(scene) {
  const bones = {}
  for (const [role, aliases] of Object.entries(avatarBoneAliases)) {
    bones[role] = aliases.map((name) => scene.getObjectByName?.(name)).find((object) => object?.isBone) || null
  }
  const missing = essentialRigRoles.filter((role) => !bones[role])
  const fingerRoles = Object.keys(bones).filter((role) => /(?:Thumb|Index|Middle|Ring|Pinky)\d$/.test(role))
  return {
    bones,
    missing,
    capabilities: {
      arms: ['leftArm', 'leftForeArm', 'leftHand', 'rightArm', 'rightForeArm', 'rightHand'].every((role) => bones[role]),
      shoulders: Boolean(bones.leftShoulder && bones.rightShoulder),
      fingerBones: fingerRoles.filter((role) => bones[role]).length,
      fullFingerRig: fingerRoles.filter((role) => bones[role]).length === 30,
      headAndNeck: Boolean(bones.head && bones.neck),
    },
  }
}

export function inspectAvatarCapabilities(scene, animations = []) {
  const rig = mapAvatarRig(scene)
  let meshCount = 0
  let boneCount = 0
  let skinnedMeshCount = 0
  let skeletonBoneCount = 0
  let meshesWithSkinWeights = 0
  let morphTargetCount = 0
  scene.traverse?.((object) => {
    if (object.isBone) boneCount += 1
    if (!object.isMesh) return
    meshCount += 1
    if (object.isSkinnedMesh) {
      skinnedMeshCount += 1
      skeletonBoneCount = Math.max(skeletonBoneCount, object.skeleton?.bones?.length || 0)
      if (object.geometry?.attributes?.skinIndex && object.geometry?.attributes?.skinWeight) meshesWithSkinWeights += 1
    }
    morphTargetCount += Object.keys(object.morphTargetDictionary || {}).length
  })
  return {
    ...rig.capabilities,
    meshCount,
    boneCount,
    skinnedMeshCount,
    skeletonBoneCount,
    meshesWithSkinWeights,
    animationClipCount: animations.length,
    morphTargetCount,
    facialRig: morphTargetCount > 0,
    missingEssentialBones: rig.missing,
  }
}

export function fingerRole(side, finger, segment) {
  return `${side.toLowerCase()}${finger}${segment}`
}
