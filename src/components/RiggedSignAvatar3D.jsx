import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { FlipHorizontal, Maximize2, Minimize2, Pause, Play, Repeat1, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { useContentTranslation } from '../context/LanguageContext.jsx'
import { getSignerCamera, signPlaybackSpeeds } from '../data/signRig.js'
import { getISLGesture } from '../data/islGestures.js'
import { getSignVisual } from '../data/signVisuals.js'
import { fingerRole, inspectAvatarCapabilities, mapAvatarRig } from '../lib/avatarRig.js'
import { configureAvatarRenderer, prepareAvatarMaterial } from '../lib/avatarMaterials.js'
import { isLowEndDevice, supportsWebGL } from '../lib/deviceCapabilities.js'
import { blendGestureSamples, sampleISLGesture } from '../lib/islGestureEngine.js'

const modelUrl = '/models/isl-signer.glb'
if (supportsWebGL()) {
  useLoader.preload(GLTFLoader, modelUrl)
}

class WebGLErrorBoundary extends Component {
  constructor(/** @type {any} */ props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

const jointPosition = new THREE.Vector3()
const lowerJointPosition = new THREE.Vector3()
const effectorPosition = new THREE.Vector3()
const targetPosition = new THREE.Vector3()
const currentDirection = new THREE.Vector3()
const targetDirection = new THREE.Vector3()
const jointWorldQuaternion = new THREE.Quaternion()
const parentWorldQuaternion = new THREE.Quaternion()
const parentInverseQuaternion = new THREE.Quaternion()
const rotationDelta = new THREE.Quaternion()
const desiredWorldQuaternion = new THREE.Quaternion()
const desiredLocalQuaternion = new THREE.Quaternion()
const constrainedQuaternion = new THREE.Quaternion()
const localDeltaQuaternion = new THREE.Quaternion()
const localEuler = new THREE.Euler()
const polePosition = new THREE.Vector3()
const armAxis = new THREE.Vector3()
const projectedElbow = new THREE.Vector3()
const projectedPole = new THREE.Vector3()
const poleCross = new THREE.Vector3()

export function RiggedSignAvatar3D({
  term,
  compact = false,
  decorative = false,
  cycleSeconds,
  controls = !compact && !decorative,
  onPlaybackChange,
}) {
  const tr = useContentTranslation()
  const sign = useMemo(() => ({ ...getSignVisual(term), term }), [term])
  const gesture = useMemo(() => getISLGesture(term), [term])
  const resolvedCycleSeconds = cycleSeconds || gesture?.durationSeconds || 2.25
  const cameraFraming = useMemo(() => getSignerCamera(compact), [compact])
  const rootRef = useRef(/** @type {HTMLDivElement|null} */ (null))
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [mirrored, setMirrored] = useState(false)
  const [loopSegment, setLoopSegment] = useState(false)
  const [replayNonce, setReplayNonce] = useState(0)
  const [cameraResetNonce, setCameraResetNonce] = useState(0)
  const [cameraCommand, setCameraCommand] = useState(/** @type {{ type: string, nonce: number } | null} */ (null))
  const [fullscreen, setFullscreen] = useState(false)
  const [rigReport, setRigReport] = useState(/** @type {ReturnType<typeof inspectAvatarCapabilities> | null} */ (null))
  const [webglUnavailable, setWebglUnavailable] = useState(() => !supportsWebGL())
  const label = tr(`Imported 3D ISL signer guide for ${tr(term)}. ${tr(sign.cue)}`)
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const lowPower = compact || isLowEndDevice()

  useEffect(() => {
    onPlaybackChange?.({ playing, speed, replayNonce })
  }, [onPlaybackChange, playing, replayNonce, speed])

  useEffect(() => {
    const handleFullscreenChange = () => setFullscreen(document.fullscreenElement === rootRef.current)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    if (!rootRef.current?.requestFullscreen) return
    if (document.fullscreenElement) await document.exitFullscreen()
    else await rootRef.current.requestFullscreen()
  }, [])

  const fallbackView = (
    <div
      className={`sign-avatar-3d sign-avatar-3d--fallback ${compact ? 'sign-avatar-3d--compact' : ''}`}
      role={decorative && !controls ? undefined : 'img'}
      aria-label={decorative && !controls ? undefined : label}
      aria-hidden={(decorative && !controls) || undefined}
    >
      <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] p-5 text-center">
        <span className="text-xs font-semibold tracking-wider text-[var(--accent)] uppercase">
          {tr('2D sign guide')}
        </span>
        <strong className="text-lg text-[var(--ink)]">{tr(term)}</strong>
        <p className="max-w-xs text-sm text-[var(--muted)]">{tr(sign.cue)}</p>
        {!compact && (
          <span className="text-xs text-[var(--muted)]">
            {tr('3D preview unavailable on this device')}
          </span>
        )}
      </div>
    </div>
  )

  if (webglUnavailable) return fallbackView

  return (
    <WebGLErrorBoundary fallback={fallbackView}>
      <div
        ref={rootRef}
        className={`sign-avatar-3d sign-avatar-3d--webgl motion-${sign.motion} ${compact ? 'sign-avatar-3d--compact' : ''} ${mirrored ? 'sign-avatar--mirrored' : ''}`}
        role={decorative && !controls ? undefined : 'group'}
        aria-label={decorative && !controls ? undefined : label}
        aria-hidden={(decorative && !controls) || undefined}
      >
        <Canvas
          data-no-translate="true"
          shadows={!lowPower}
          dpr={[1, lowPower ? 1.25 : 1.6]}
          camera={{ position: cameraFraming.position, fov: cameraFraming.fov, near: 0.1, far: 20 }}
          gl={{
            antialias: !lowPower,
            alpha: true,
            powerPreference: lowPower ? 'low-power' : 'high-performance',
            preserveDrawingBuffer: false,
          }}
          onCreated={({ gl }) => {
            configureAvatarRenderer(gl, { shadows: !lowPower })
            gl.domElement.addEventListener(
              'webglcontextlost',
              (event) => {
                event.preventDefault()
                setWebglUnavailable(true)
              },
              { once: true },
            )
          }}
        >
        <StudioEnvironment />
        <ambientLight intensity={0.34} />
        <hemisphereLight args={['#fff4df', '#40584f', 0.46]} />
        <directionalLight
          castShadow={!lowPower}
          position={[2.8, 4.5, 4]}
          intensity={1.05}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-3, 2.2, 2]} intensity={0.32} color="#bcd6ee" />
        <directionalLight position={[0.5, 2.8, -3]} intensity={0.24} color="#f3cf63" />
        <Suspense fallback={null}>
          <AvatarModel
            term={term}
            lowPower={lowPower}
            reduceMotion={reduceMotion}
            cycleSeconds={resolvedCycleSeconds}
            playing={playing}
            speed={speed}
            replayNonce={replayNonce}
            loopSegment={loopSegment}
            onRigReport={setRigReport}
          />
        </Suspense>
        <CameraController framing={cameraFraming} enabled={controls} resetNonce={cameraResetNonce} command={cameraCommand} />
        {!compact && (
          <>
            <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, 0]}>
              <circleGeometry args={[1.05, 64]} />
              <meshStandardMaterial color="#eef0e7" roughness={0.9} transparent opacity={0.82} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.011, 0]}>
              <ringGeometry args={[0.82, 0.85, 64]} />
              <meshBasicMaterial color="#3f7a61" transparent opacity={0.35} />
            </mesh>
          </>
        )}
      </Canvas>
      {!compact && (
        <span
          className="sign-avatar-rig-badge"
          title={tr('This GLB has no facial morph targets; head and neck movement provide non-manual cues.')}
        >
          {tr('Imported GLB')} · {rigReport?.fingerBones ?? 30}/30 {tr('finger bones')}
        </span>
      )}
      {controls && (
        <div className="sign-avatar-controls" aria-label={tr('3D signer controls')}>
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-pressed={playing}
            aria-label={tr(playing ? 'Pause sign' : 'Play sign')}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button type="button" onClick={() => setReplayNonce((value) => value + 1)} aria-label={tr('Replay sign')}>
            <RotateCcw size={16} />
          </button>
          <label className="sign-avatar-speed-control">
            <span>{tr('Speed')}</span>
            <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} aria-label={tr('Animation speed')}>
              {signPlaybackSpeeds.map((playbackSpeed) => (
                <option key={playbackSpeed} value={playbackSpeed}>
                  {playbackSpeed}×
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setSpeed((current) => (current <= 0.5 ? 1 : 0.25))}
            className={speed <= 0.5 ? 'is-active' : ''}
            aria-pressed={speed <= 0.5}
            aria-label={tr(speed <= 0.5 ? 'Disable slow motion' : 'Enable slow motion')}
          >
            {tr('Slow')}
          </button>
          <button
            type="button"
            onClick={() => setMirrored((value) => !value)}
            className={mirrored ? 'is-active' : ''}
            aria-pressed={mirrored}
            aria-label={tr(mirrored ? 'Disable mirror view' : 'Enable mirror view')}
            title={tr('Mirror view (so learners can copy from their own perspective)')}
          >
            <FlipHorizontal size={16} />
            <span>{tr('Mirror')}</span>
          </button>
          <button
            type="button"
            onClick={() => setLoopSegment((value) => !value)}
            className={loopSegment ? 'is-active' : ''}
            aria-pressed={loopSegment}
            aria-label={tr(loopSegment ? 'Disable segment loop' : 'Loop core gesture segment')}
            title={tr('Loop the core sign motion without return to rest')}
          >
            <Repeat1 size={16} />
            <span>{tr('Loop')}</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraCommand({ type: 'zoom-in', nonce: Date.now() })}
            aria-label={tr('Zoom in on hands')}
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            onClick={() => setCameraCommand({ type: 'zoom-out', nonce: Date.now() })}
            aria-label={tr('Zoom out from signer')}
          >
            <ZoomOut size={16} />
          </button>
          <button type="button" onClick={() => setCameraResetNonce((value) => value + 1)} aria-label={tr('Reset camera')}>
            {tr('Reset view')}
          </button>
          <button type="button" onClick={toggleFullscreen} aria-label={tr(fullscreen ? 'Exit fullscreen' : 'Enter fullscreen')}>
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      )}
      </div>
    </WebGLErrorBoundary>
  )
}

function StudioEnvironment() {
  const { gl } = useThree()
  const environmentTarget = useMemo(() => {
    const generator = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = generator.fromScene(room, 0.04)
    room.dispose?.()
    generator.dispose()
    return target
  }, [gl])

  useEffect(() => () => environmentTarget.dispose(), [environmentTarget])

  return <primitive attach="environment" object={environmentTarget.texture} />
}

function CameraController({ framing, enabled, resetNonce, command }) {
  const { camera, gl } = useThree()
  const controlsRef = useRef(
    /** @type {import('three').EventDispatcher & { target: import('three').Vector3, update: () => void, reset: () => void, dispose: () => void, object?: import('three').Camera } | null} */ (
      null
    ),
  )

  useEffect(() => {
    camera.position.fromArray(framing.position)
    camera.lookAt(...framing.target)
    camera.updateProjectionMatrix()
    if (controlsRef.current) {
      controlsRef.current.target.fromArray(framing.target)
      controlsRef.current.update()
    }
  }, [camera, framing, resetNonce])

  useEffect(() => {
    if (!enabled) return undefined
    const orbit = new OrbitControls(camera, gl.domElement)
    orbit.target.fromArray(framing.target)
    orbit.enableDamping = true
    orbit.dampingFactor = 0.08
    orbit.enablePan = false
    orbit.minDistance = 2.25
    orbit.maxDistance = 5
    orbit.minPolarAngle = 0.75
    orbit.maxPolarAngle = 2.15
    orbit.minAzimuthAngle = -0.85
    orbit.maxAzimuthAngle = 0.85
    orbit.update()
    controlsRef.current = orbit
    return () => {
      orbit.dispose()
      controlsRef.current = null
    }
  }, [camera, enabled, framing, gl.domElement])

  useEffect(() => {
    const orbit = controlsRef.current
    if (!orbit || !command) return
    const offset = camera.position.clone().sub(orbit.target)
    const factor = command.type === 'zoom-in' ? 0.82 : 1.22
    const distance = THREE.MathUtils.clamp(offset.length() * factor, orbit.minDistance, orbit.maxDistance)
    camera.position.copy(orbit.target).add(offset.setLength(distance))
    orbit.update()
  }, [camera, command])

  useFrame(() => controlsRef.current?.update())
  return null
}

function AvatarModel({ term, lowPower, reduceMotion, cycleSeconds, playing, speed, replayNonce, loopSegment, onRigReport }) {
  const { gl } = useThree()
  const gltf = useLoader(GLTFLoader, modelUrl)
  const scene = useMemo(() => {
    const clonedScene = cloneSkeleton(gltf.scene)
    clonedScene.traverse((object) => {
      if (!object.isMesh || !object.material) return
      object.material = Array.isArray(object.material) ? object.material.map((material) => material.clone()) : object.material.clone()
    })
    return clonedScene
  }, [gltf.scene])
  const rig = useMemo(() => mapAvatarRig(scene), [scene])
  const bones = rig.bones
  const restQuaternions = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(bones)
          .filter(([, bone]) => bone)
          .map(([role, bone]) => [role, bone.quaternion.clone()]),
      ),
    [bones],
  )
  const activeTermRef = useRef(term)
  const replayRef = useRef(replayNonce)
  const phaseRef = useRef(0)
  const transitionProgressRef = useRef(1)
  const transitionSourceRef = useRef(/** @type {ReturnType<typeof sampleISLGesture> | null} */ (null))
  const renderedPoseRef = useRef(sampleISLGesture(term, 0))

  useEffect(() => {
    onRigReport?.(inspectAvatarCapabilities(scene, gltf.animations))
  }, [gltf.animations, onRigReport, scene])

  useEffect(() => {
    const maxAnisotropy = gl.capabilities.getMaxAnisotropy()
    scene.traverse((object) => {
      if (!object.isMesh) return
      object.castShadow = !lowPower
      object.receiveShadow = !lowPower
      object.frustumCulled = false
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.filter(Boolean).forEach((material) => prepareAvatarMaterial(material, maxAnisotropy))
    })
  }, [gl, lowPower, scene])

  useEffect(
    () => () => {
      scene.traverse((object) => {
        if (!object.isMesh) return
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.filter(Boolean).forEach((material) => material.dispose())
      })
    },
    [scene],
  )

  useFrame((_, delta) => {
    if (activeTermRef.current !== term || replayRef.current !== replayNonce) {
      transitionSourceRef.current = renderedPoseRef.current
      transitionProgressRef.current = 0
      phaseRef.current = 0
      activeTermRef.current = term
      replayRef.current = replayNonce
    }

    const duration = Math.max(0.8, cycleSeconds)
    if (playing && !reduceMotion) {
      if (loopSegment) {
        const segStart = 0.25
        const segEnd = 0.75
        const cur = phaseRef.current < segStart || phaseRef.current > segEnd ? segStart : phaseRef.current
        phaseRef.current = segStart + ((cur - segStart + (delta * speed) / duration) % (segEnd - segStart))
      } else {
        phaseRef.current = (phaseRef.current + (delta * speed) / duration) % 1
      }
    }
    const sampledPose = sampleISLGesture(term, reduceMotion ? 0.5 : phaseRef.current)
    if (!sampledPose) return

    transitionProgressRef.current = Math.min(1, transitionProgressRef.current + delta / 0.32)
    const pose = blendGestureSamples(transitionSourceRef.current, sampledPose, transitionProgressRef.current)
    constrainHandSeparation(pose, pose.allowHandContact)
    renderedPoseRef.current = pose

    resetBones(bones, restQuaternions)
    applyShoulderPose(bones, restQuaternions, pose.shoulders)
    scene.updateMatrixWorld(true)
    solveArm(scene, bones, restQuaternions, 'right', pose.right.target, pose.right.elbowHint, lowPower ? 5 : 7)
    solveArm(scene, bones, restQuaternions, 'left', pose.left.target, pose.left.elbowHint, lowPower ? 5 : 7)
    applyHandPose(bones, restQuaternions, 'right', pose.right)
    applyHandPose(bones, restQuaternions, 'left', pose.left)
    applyHeadPose(bones, restQuaternions, pose.head)
    scene.updateMatrixWorld(true)
  })

  return <primitive object={scene} position={[0, 0, 0]} />
}

function resetBones(bones, restQuaternions) {
  Object.entries(bones).forEach(([role, bone]) => {
    if (bone && restQuaternions[role]) bone.quaternion.copy(restQuaternions[role])
  })
}

function solveArm(scene, bones, restQuaternions, side, requestedTarget, elbowHint, iterations) {
  const upperRole = `${side}Arm`
  const lowerRole = `${side}ForeArm`
  const handRole = `${side}Hand`
  const upper = bones[upperRole]
  const lower = bones[lowerRole]
  const effector = bones[handRole]
  if (!upper || !lower || !effector) return

  targetPosition.fromArray(requestedTarget)
  constrainArmTarget(upper, lower, effector, targetPosition)

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    for (const [role, joint, maxAngle] of [
      [lowerRole, lower, 2.45],
      [upperRole, upper, 2.2],
    ]) {
      scene.updateMatrixWorld(true)
      joint.getWorldPosition(jointPosition)
      effector.getWorldPosition(effectorPosition)
      currentDirection.subVectors(effectorPosition, jointPosition)
      targetDirection.subVectors(targetPosition, jointPosition)
      if (currentDirection.lengthSq() < 1e-8 || targetDirection.lengthSq() < 1e-8) continue

      rotationDelta.setFromUnitVectors(currentDirection.normalize(), targetDirection.normalize())
      joint.getWorldQuaternion(jointWorldQuaternion)
      desiredWorldQuaternion.copy(rotationDelta).multiply(jointWorldQuaternion)
      joint.parent.getWorldQuaternion(parentWorldQuaternion)
      parentInverseQuaternion.copy(parentWorldQuaternion).invert()
      desiredLocalQuaternion.copy(parentInverseQuaternion).multiply(desiredWorldQuaternion).normalize()
      constrainedQuaternion.copy(desiredLocalQuaternion)
      const rest = restQuaternions[role]
      const angularDistance = rest.angleTo(constrainedQuaternion)
      if (angularDistance > maxAngle) constrainedQuaternion.copy(rest).slerp(constrainedQuaternion, maxAngle / angularDistance)
      joint.quaternion.slerp(constrainedQuaternion, 0.78).normalize()
    }
  }
  applyElbowPole(scene, upper, lower, effector, elbowHint)
}

function constrainArmTarget(upper, lower, effector, target) {
  target.x = THREE.MathUtils.clamp(target.x, -0.78, 0.78)
  target.y = THREE.MathUtils.clamp(target.y, 0.8, 1.88)
  target.z = THREE.MathUtils.clamp(target.z, 0.04, 0.72)
  if (target.y > 0.92 && target.y < 1.62 && Math.abs(target.x) < 0.24) target.z = Math.max(target.z, 0.16)
  upper.getWorldPosition(jointPosition)
  lower.getWorldPosition(lowerJointPosition)
  effector.getWorldPosition(effectorPosition)
  const reach = jointPosition.distanceTo(lowerJointPosition) + lowerJointPosition.distanceTo(effectorPosition)
  targetDirection.subVectors(target, jointPosition)
  if (targetDirection.length() > reach * 0.985) target.copy(jointPosition).add(targetDirection.setLength(reach * 0.985))
}

function applyElbowPole(scene, upper, lower, effector, requestedPole) {
  if (!requestedPole) return
  scene.updateMatrixWorld(true)
  upper.getWorldPosition(jointPosition)
  lower.getWorldPosition(lowerJointPosition)
  effector.getWorldPosition(effectorPosition)
  polePosition.fromArray(requestedPole)
  armAxis.subVectors(effectorPosition, jointPosition)
  if (armAxis.lengthSq() < 1e-8) return
  armAxis.normalize()
  projectedElbow.subVectors(lowerJointPosition, jointPosition).addScaledVector(armAxis, -projectedElbow.dot(armAxis))
  projectedPole.subVectors(polePosition, jointPosition).addScaledVector(armAxis, -projectedPole.dot(armAxis))
  if (projectedElbow.lengthSq() < 1e-8 || projectedPole.lengthSq() < 1e-8) return
  projectedElbow.normalize()
  projectedPole.normalize()
  const signedAngle = Math.atan2(armAxis.dot(poleCross.crossVectors(projectedElbow, projectedPole)), projectedElbow.dot(projectedPole))
  const correction = THREE.MathUtils.clamp(signedAngle * 0.35, -0.28, 0.28)
  rotationDelta.setFromAxisAngle(armAxis, correction)
  upper.getWorldQuaternion(jointWorldQuaternion)
  desiredWorldQuaternion.copy(rotationDelta).multiply(jointWorldQuaternion)
  upper.parent.getWorldQuaternion(parentWorldQuaternion)
  parentInverseQuaternion.copy(parentWorldQuaternion).invert()
  desiredLocalQuaternion.copy(parentInverseQuaternion).multiply(desiredWorldQuaternion).normalize()
  upper.quaternion.slerp(desiredLocalQuaternion, 0.45).normalize()
}

function constrainHandSeparation(pose, allowContact) {
  if (allowContact || !pose.left.active || !pose.right.active) return
  const distance = Math.hypot(...pose.right.target.map((value, index) => value - pose.left.target[index]))
  if (distance >= 0.09) return
  const correction = (0.09 - distance) / 2
  pose.right.target[0] -= correction
  pose.left.target[0] += correction
}

function applyHandPose(bones, restQuaternions, side, pose) {
  const handRole = `${side}Hand`
  const hand = bones[handRole]
  if (!hand) return
  localEuler.set(
    THREE.MathUtils.clamp(pose.rotation[0], -1.3, 1.3),
    THREE.MathUtils.clamp(pose.rotation[1], -1.4, 1.4),
    THREE.MathUtils.clamp(pose.rotation[2], -1.5, 1.5),
  )
  localDeltaQuaternion.setFromEuler(localEuler)
  hand.quaternion.copy(restQuaternions[handRole]).multiply(localDeltaQuaternion).normalize()
  applyFingerConfiguration(bones, restQuaternions, side, pose.fingers, pose.splay, pose.fingerJoints)
}

function applyFingerConfiguration(bones, restQuaternions, side, fingers, splay = {}, fingerJoints = {}) {
  const mirror = side === 'left' ? -1 : 1
  for (const [finger, curl] of Object.entries(fingers)) {
    const rigFinger = finger[0].toUpperCase() + finger.slice(1)
    for (const segment of [1, 2, 3]) {
      const role = fingerRole(side, rigFinger, segment)
      const bone = bones[role]
      if (!bone) continue
      const authoredJoint = fingerJoints[finger]?.[segment - 1]
      if (authoredJoint) {
        const abductionLimit = finger === 'thumb' ? 0.75 : 0.58
        localEuler.set(
          THREE.MathUtils.clamp(authoredJoint.flexion || 0, -0.12, 1.42),
          THREE.MathUtils.clamp((authoredJoint.twist || 0) * mirror, -0.45, 0.45),
          THREE.MathUtils.clamp((authoredJoint.abduction || 0) * mirror, -abductionLimit, abductionLimit),
        )
        localDeltaQuaternion.setFromEuler(localEuler)
        bone.quaternion.copy(restQuaternions[role]).multiply(localDeltaQuaternion).normalize()
        continue
      }
      const amount = curl * (segment === 1 ? 0.62 : segment === 2 ? 0.82 : 0.58)
      const convergence = segment === 1 ? (splay[finger] || 0) * mirror : 0
      if (finger === 'thumb') localEuler.set(amount * 0.5, amount * mirror * 0.24, amount * 0.18 + convergence)
      else localEuler.set(amount, 0, convergence)
      localDeltaQuaternion.setFromEuler(localEuler)
      bone.quaternion.copy(restQuaternions[role]).multiply(localDeltaQuaternion).normalize()
    }
  }
}

function applyShoulderPose(bones, restQuaternions, pose) {
  for (const [side, lift] of [
    ['right', pose.rightLift],
    ['left', pose.leftLift],
  ]) {
    const role = `${side}Shoulder`
    const shoulder = bones[role]
    if (!shoulder) continue
    localEuler.set(0, 0, side === 'right' ? -lift : lift)
    localDeltaQuaternion.setFromEuler(localEuler)
    shoulder.quaternion.copy(restQuaternions[role]).multiply(localDeltaQuaternion).normalize()
  }
}

function applyHeadPose(bones, restQuaternions, pose) {
  for (const { role, weight } of [
    { role: 'neck', weight: 1 },
    { role: 'head', weight: 0.45 },
  ]) {
    const bone = bones[role]
    if (!bone) continue
    localEuler.set(pose.nod * weight, 0, pose.tilt * (role === 'head' ? 0.35 : 1))
    localDeltaQuaternion.setFromEuler(localEuler)
    bone.quaternion.copy(restQuaternions[role]).multiply(localDeltaQuaternion).normalize()
  }
}
