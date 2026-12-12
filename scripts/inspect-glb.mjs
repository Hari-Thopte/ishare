import fs from 'node:fs'
import path from 'node:path'

const modelPath = path.resolve(process.argv[2] || 'public/models/isl-signer.glb')
const buffer = fs.readFileSync(modelPath)
if (buffer.readUInt32LE(0) !== 0x46546c67 || buffer.readUInt32LE(4) !== 2) throw new Error('Expected a GLB 2.0 file.')

let offset = 12
let document
let binaryChunk
while (offset < buffer.length) {
  const chunkLength = buffer.readUInt32LE(offset)
  const chunkType = buffer.readUInt32LE(offset + 4)
  const chunk = buffer.subarray(offset + 8, offset + 8 + chunkLength)
  if (chunkType === 0x4e4f534a) document = JSON.parse(chunk.toString('utf8').replace(/[\u0000\s]+$/u, ''))
  if (chunkType === 0x004e4942) binaryChunk = chunk
  offset += 8 + chunkLength
}
if (!document || !binaryChunk) throw new Error('The GLB is missing its JSON or binary chunk.')

const parentByIndex = new Map()
for (let index = 0; index < (document.nodes || []).length; index += 1) {
  for (const child of document.nodes[index].children || []) parentByIndex.set(child, index)
}
const jointIndices = new Set((document.skins || []).flatMap((skin) => skin.joints || []))
const bones = [...jointIndices].map((index) => ({
  name: document.nodes[index]?.name || '',
  parent: document.nodes[parentByIndex.get(index)]?.name || null,
  children: (document.nodes[index]?.children || [])
    .filter((child) => jointIndices.has(child))
    .map((child) => document.nodes[child]?.name || ''),
}))

const meshes = (document.meshes || []).map((mesh, meshIndex) => ({
  name: mesh.name || `mesh-${meshIndex}`,
  primitives: mesh.primitives.map((primitive) => ({
    vertices: document.accessors?.[primitive.attributes?.POSITION]?.count || 0,
    attributes: Object.keys(primitive.attributes || {}),
    morphTargets: primitive.targets?.length || 0,
    skinWeights: inspectWeights(primitive),
  })),
}))

const report = {
  file: modelPath,
  bytes: buffer.length,
  asset: document.asset,
  scenes: document.scenes?.length || 0,
  nodes: document.nodes?.length || 0,
  bones: bones.length,
  fingerBones: bones.filter((bone) => /Hand(?:Thumb|Index|Middle|Ring|Pinky)[123]$/.test(bone.name)).length,
  skeletonHierarchy: bones,
  skins: (document.skins || []).map((skin) => ({
    name: skin.name || '',
    joints: skin.joints?.length || 0,
    inverseBindMatrices: document.accessors?.[skin.inverseBindMatrices]?.count || 0,
  })),
  meshes,
  materials: (document.materials || []).map((material, index) => ({
    name: material.name || `material-${index}`,
    baseColorFactor: material.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1],
    baseColorTexture: material.pbrMetallicRoughness?.baseColorTexture?.index ?? null,
    metallicFactor: material.pbrMetallicRoughness?.metallicFactor ?? 1,
    roughnessFactor: material.pbrMetallicRoughness?.roughnessFactor ?? 1,
    metallicRoughnessTexture: material.pbrMetallicRoughness?.metallicRoughnessTexture?.index ?? null,
    normalTexture: material.normalTexture?.index ?? null,
    alphaMode: material.alphaMode || 'OPAQUE',
    doubleSided: Boolean(material.doubleSided),
  })),
  textures: (document.textures || []).length,
  images: (document.images || []).map((image, index) => ({
    name: image.name || `image-${index}`,
    mimeType: image.mimeType || null,
    bytes: document.bufferViews?.[image.bufferView]?.byteLength || null,
  })),
  morphTargets: (document.meshes || []).reduce(
    (count, mesh) => count + (mesh.primitives || []).reduce((sum, primitive) => sum + (primitive.targets?.length || 0), 0),
    0,
  ),
  animations: (document.animations || []).map((animation) => ({
    name: animation.name || '',
    channels: animation.channels?.length || 0,
    targetProperties: [...new Set((animation.channels || []).map((channel) => channel.target?.path))],
  })),
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)

function inspectWeights(primitive) {
  const weightAccessors = ['WEIGHTS_0', 'WEIGHTS_1'].map((name) => primitive.attributes?.[name]).filter(Number.isInteger)
  if (!weightAccessors.length) return null
  const weightSets = weightAccessors.map(readAccessor)
  const vertexCount = weightSets[0].length
  let minSum = Number.POSITIVE_INFINITY
  let maxSum = 0
  let maxInfluences = 0
  let zeroWeightVertices = 0
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const values = weightSets.flatMap((set) => set[vertex])
    const sum = values.reduce((total, value) => total + value, 0)
    minSum = Math.min(minSum, sum)
    maxSum = Math.max(maxSum, sum)
    maxInfluences = Math.max(maxInfluences, values.filter((value) => value > 0.00001).length)
    if (sum <= 0.00001) zeroWeightVertices += 1
  }
  return {
    sets: weightSets.length,
    maxInfluences,
    zeroWeightVertices,
    minimumWeightSum: Number(minSum.toFixed(5)),
    maximumWeightSum: Number(maxSum.toFixed(5)),
  }
}

function readAccessor(accessorIndex) {
  const accessor = document.accessors[accessorIndex]
  const view = document.bufferViews[accessor.bufferView]
  const componentCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[accessor.type]
  const componentBytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType]
  const stride = view.byteStride || componentCount * componentBytes
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0)
  return Array.from({ length: accessor.count }, (_, itemIndex) =>
    Array.from({ length: componentCount }, (_, componentIndex) =>
      readComponent(start + itemIndex * stride + componentIndex * componentBytes, accessor.componentType, accessor.normalized),
    ),
  )
}

function readComponent(byteOffset, componentType, normalized) {
  const view = new DataView(binaryChunk.buffer, binaryChunk.byteOffset, binaryChunk.byteLength)
  const readers = {
    5120: () => view.getInt8(byteOffset),
    5121: () => view.getUint8(byteOffset),
    5122: () => view.getInt16(byteOffset, true),
    5123: () => view.getUint16(byteOffset, true),
    5125: () => view.getUint32(byteOffset, true),
    5126: () => view.getFloat32(byteOffset, true),
  }
  const value = readers[componentType]()
  if (!normalized) return value
  if (componentType === 5121) return value / 255
  if (componentType === 5123) return value / 65535
  if (componentType === 5120) return Math.max(value / 127, -1)
  if (componentType === 5122) return Math.max(value / 32767, -1)
  return value
}
