import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Camera,
  CameraOff,
  CircleDot,
  Columns2,
  Hand,
  Info,
  Lightbulb,
  LockKeyhole,
  MonitorUp,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, PageLoader } from '../components/AsyncState.jsx'
import { OnboardingCoach } from '../components/OnboardingCoach.jsx'
import { isLowEndDevice } from '../lib/deviceCapabilities.js'
import { areShortcutsEnabled } from '../lib/shortcuts.js'
import { PageHeader } from '../components/PageHeader.jsx'
import { ContributeSignModal } from '../components/ContributeSignModal.jsx'
import { SignVisual } from '../components/SignVisual.jsx'
import { signPracticePrompts } from '../data/signVisuals.js'
import { getHandGate, MAX_DETECTABLE_HANDS } from '../lib/handGate.js'
import { compactLandmarkFrame, compareAgainstReferences, identifySignSequence, validateSequence } from '../lib/signRecognition.js'
import { analyzeFacialExpressions } from '../lib/faceExpressionDetection.js'
import { api } from '../lib/api.js'
import { trackEvent } from '../lib/telemetry.js'
import {
  drawLandmarks,
  estimateBrightness,
  holisticModel,
  loadTemplates,
  maxReferences,
  templateKey,
} from '../components/practice/practiceCanvasUtils.js'
import { RecognitionResult } from '../components/practice/RecognitionResult.jsx'
import { SignBackAvatarPanel } from '../components/practice/SignBackAvatarPanel.jsx'
import { TeacherReferenceSetup } from '../components/practice/TeacherReferenceSetup.jsx'
import { SignPerformanceComparator } from '../components/practice/SignPerformanceComparator.jsx'
import { TwoPersonPracticeRoom } from '../components/practice/TwoPersonPracticeRoom.jsx'

const targets = Object.keys(signPracticePrompts)
const captureDuration = 3000

export function PracticePage() {
  const videoRef = useRef(/** @type {HTMLVideoElement|null} */ (null))
  const canvasRef = useRef(/** @type {HTMLCanvasElement|null} */ (null))
  const lightCanvasRef = useRef(/** @type {HTMLCanvasElement|null} */ (null))
  const streamRef = useRef(/** @type {MediaStream|null} */ (null))
  const frameRef = useRef(/** @type {number | null} */ (null))
  const detectorRef = useRef(
    /** @type {{ detectForVideo: (video: HTMLVideoElement, timestampMs: number) => { landmarks?: unknown[][], faceLandmarks?: unknown[][], poseLandmarks?: unknown[][], leftHandLandmarks?: unknown[], rightHandLandmarks?: unknown[] }, close?: () => void } | null} */ (
      null
    ),
  )
  const crowdDetectorRef = useRef(
    /** @type {{ detectForVideo: (video: HTMLVideoElement, timestampMs: number) => { landmarks?: unknown[] }, close?: () => void } | null} */ (
      null
    ),
  )
  const detectorModeRef = useRef('holistic')
  const crowdHandCountRef = useRef(0)
  const lastCrowdCheckRef = useRef(0)
  const captureSessionRef = useRef(/** @type {import('../types.d.ts').CaptureSession | null} */ (null))
  const captureActiveRef = useRef(false)
  const countdownTimerRef = useRef(/** @type {ReturnType<typeof setInterval> | undefined} */ (undefined))
  const finishTimerRef = useRef(/** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined))
  const templatesRef = useRef(/** @type {Record<string, unknown[]>} */ ({}))
  const lastLightCheckRef = useRef(0)
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('Camera is off')
  const [hands, setHands] = useState(0)
  const [bodyTracked, setBodyTracked] = useState(false)
  const [lighting, setLighting] = useState('unknown')
  const [modelMode, setModelMode] = useState('holistic')
  const [devices, setDevices] = useState(/** @type {MediaDeviceInfo[]} */ ([]))
  const [selectedDevice, setSelectedDevice] = useState('')
  const [mirrored, setMirrored] = useState(true)
  const [sideBySide, setSideBySide] = useState(false)
  const [signBackMode, setSignBackMode] = useState(false)
  const [target, setTarget] = useState('Good morning')
  const [referenceTarget, setReferenceTarget] = useState('Good morning')
  const [templates, setTemplates] = useState(loadTemplates)
  const [capture, setCapture] = useState(
    /** @type {{ phase: string, count: number, progress: number, mode: string | null, target: string }} */ ({
      phase: 'idle',
      count: 0,
      progress: 0,
      mode: null,
      target: '',
    }),
  )
  const [recognition, setRecognition] = useState(/** @type {Record<string, unknown> | null} */ (null))
  const [contributeOpen, setContributeOpen] = useState(false)
  const [practiceTab, setPracticeTab] = useState('solo') // 'solo' | 'comparator' | 'two-person'
  const [lastFrames, setLastFrames] = useState(/** @type {import('../types.d.ts').PracticeFrame[]} */ ([]))
  const [practiceAccess, setPracticeAccess] = useState(/** @type {import('../types.d.ts').PracticeAccessStatus | null} */ (null))
  const [accessState, setAccessState] = useState('loading')
  const [accessError, setAccessError] = useState('')

  const loadPracticeAccess = useCallback(async () => {
    setAccessState('loading')
    setAccessError('')
    try {
      setPracticeAccess(await api('/practice/access'))
      setAccessState('ready')
    } catch (error) {
      setAccessError(error.message)
      setAccessState('error')
    }
  }, [])

  useEffect(() => {
    loadPracticeAccess()
  }, [loadPracticeAccess])

  useEffect(() => {
    templatesRef.current = templates
    localStorage.setItem(templateKey, JSON.stringify(templates))
  }, [templates])
  useEffect(() => {
    const learnedTargets = targets.filter((item) => templates[item]?.length)
    if (learnedTargets.length && !learnedTargets.includes(target)) {
      setTarget(learnedTargets[0])
      setRecognition(null)
    }
  }, [target, templates])
  useEffect(
    () => () => {
      clearInterval(countdownTimerRef.current)
      clearTimeout(finishTimerRef.current)
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      detectorRef.current?.close?.()
      if (crowdDetectorRef.current !== detectorRef.current) crowdDetectorRef.current?.close?.()
    },
    [],
  )

  const clearCaptureTimers = () => {
    clearInterval(countdownTimerRef.current)
    clearTimeout(finishTimerRef.current)
    countdownTimerRef.current = undefined
    finishTimerRef.current = undefined
    captureSessionRef.current = null
    captureActiveRef.current = false
    setCapture({ phase: 'idle', count: 0, progress: 0, mode: null, target: '' })
  }

  const stopCamera = () => {
    clearCaptureTimers()
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    const context = canvasRef.current?.getContext('2d')
    if (context && canvasRef.current) context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
    setStatus('idle')
    setMessage('Camera is off')
    setHands(0)
    crowdHandCountRef.current = 0
    lastCrowdCheckRef.current = 0
    setBodyTracked(false)
    setLighting('unknown')
  }

  const initDetector = async () => {
    if (detectorRef.current) return detectorRef.current
    const { FilesetResolver, HandLandmarker, HolisticLandmarker } = await import('@mediapipe/tasks-vision')
    const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm')
    const holisticOptions = /** @type {import('@mediapipe/tasks-vision').HolisticLandmarkerOptions} */ ({
      baseOptions: { modelAssetPath: holisticModel },
      runningMode: 'VIDEO',
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minHandLandmarksConfidence: 0.5,
      outputFaceBlendshapes: false,
      outputPoseSegmentationMasks: false,
    })
    const handOptions = /** @type {import('@mediapipe/tasks-vision').HandLandmarkerOptions} */ ({
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numHands: MAX_DETECTABLE_HANDS,
      minHandDetectionConfidence: 0.55,
      minTrackingConfidence: 0.5,
    })
    const lowEnd = isLowEndDevice()
    if (lowEnd) {
      detectorRef.current = await HandLandmarker.createFromOptions(vision, handOptions)
      crowdDetectorRef.current = null
      detectorModeRef.current = 'hands'
      setModelMode('hands')
      return detectorRef.current
    }
    try {
      try {
        detectorRef.current = await HolisticLandmarker.createFromOptions(vision, {
          ...holisticOptions,
          baseOptions: { ...holisticOptions.baseOptions, delegate: 'GPU' },
        })
      } catch {
        detectorRef.current = await HolisticLandmarker.createFromOptions(vision, {
          ...holisticOptions,
          baseOptions: { ...holisticOptions.baseOptions, delegate: 'CPU' },
        })
      }
      detectorModeRef.current = 'holistic'
      setModelMode('holistic')
      crowdDetectorRef.current = await HandLandmarker.createFromOptions(vision, handOptions)
    } catch {
      detectorRef.current?.close?.()
      detectorRef.current = await HandLandmarker.createFromOptions(vision, handOptions)
      crowdDetectorRef.current = null
      detectorModeRef.current = 'hands'
      setModelMode('hands')
    }
    return detectorRef.current
  }

  const startCamera = async (deviceId = selectedDevice) => {
    clearCaptureTimers()
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    crowdHandCountRef.current = 0
    lastCrowdCheckRef.current = 0
    setHands(0)
    setStatus('loading')
    setMessage('Loading private on-device tracking…')
    const lowEnd = isLowEndDevice()
    const idealWidth = lowEnd ? 640 : 1280
    const idealHeight = lowEnd ? 480 : 720
    try {
      const videoConstraints = deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: idealWidth }, height: { ideal: idealHeight } }
        : { facingMode: 'user', width: { ideal: idealWidth }, height: { ideal: idealHeight } }
      const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false })
      streamRef.current = stream
      const videoEl = /** @type {HTMLVideoElement} */ (videoRef.current)
      videoEl.srcObject = stream
      await videoEl.play()
      const availableDevices = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput')
      setDevices(availableDevices)
      setSelectedDevice(stream.getVideoTracks()[0]?.getSettings().deviceId || deviceId || '')
      const detector = await initDetector()
      setStatus('running')
      setMessage(
        lowEnd
          ? 'Lighter hand-only tracking active for smooth performance on this device'
          : 'Move your hands, face, and shoulders inside the guide',
      )

      let lastDetectAt = 0
      const minDetectIntervalMs = lowEnd ? 70 : 0

      const render = () => {
        const video = videoRef.current
        const canvas = canvasRef.current
        if (!video || !canvas || !streamRef.current) return
        const now = performance.now()
        if (minDetectIntervalMs && now - lastDetectAt <= minDetectIntervalMs) {
          frameRef.current = requestAnimationFrame(render)
          return
        }
        lastDetectAt = now
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        let detectorResult
        try {
          detectorResult = detector.detectForVideo(video, now)
        } catch {
          frameRef.current = requestAnimationFrame(render)
          return
        }
        const allHands =
          detectorModeRef.current === 'holistic'
            ? [...(detectorResult.leftHandLandmarks || []), ...(detectorResult.rightHandLandmarks || [])]
            : detectorResult.landmarks || []
        let count = allHands.length
        if (crowdDetectorRef.current && now - lastCrowdCheckRef.current >= 250) {
          const crowdResult = crowdDetectorRef.current.detectForVideo(video, now)
          crowdHandCountRef.current = crowdResult.landmarks?.length || 0
          lastCrowdCheckRef.current = now
        }
        if (crowdDetectorRef.current) count = Math.max(count, crowdHandCountRef.current)
        const pose = detectorResult.poseLandmarks?.[0] || []
        const hasContext = Boolean(detectorResult.faceLandmarks?.[0]?.length && pose.length)
        drawLandmarks(canvas, allHands, pose)
        const handGate = getHandGate(count)
        setHands(count)
        setBodyTracked(hasContext)

        if (now - lastLightCheckRef.current > 800) {
          const brightness = estimateBrightness(video, lightCanvasRef)
          setLighting(brightness < 48 ? 'low' : 'good')
          lastLightCheckRef.current = now
        }

        const readyMessage = handGate.ready && hasContext ? `${handGate.message} Face and body ready.` : handGate.message
        setMessage(readyMessage)

        if (captureActiveRef.current && !handGate.ready) {
          clearCaptureTimers()
          setRecognition({ kind: 'error', message: `Recording stopped. ${handGate.message}` })
        }

        const session = captureSessionRef.current
        if (session && now - session.lastSample >= 80) {
          session.frames.push(compactLandmarkFrame(detectorResult))
          session.lastSample = now
          setCapture((current) => ({ ...current, progress: Math.min(100, ((now - session.startedAt) / captureDuration) * 100) }))
        }
        frameRef.current = requestAnimationFrame(render)
      }
      render()
    } catch (error) {
      stopCamera()
      setStatus('error')
      setMessage(
        error.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow access in browser settings and retry.'
          : 'Camera or landmark model could not start. Check your connection and retry.',
      )
    }
  }

  const beginCapture = (mode, captureTarget = target) => {
    if (status !== 'running' || capture.phase !== 'idle') return
    const handGate = getHandGate(hands)
    if (!handGate.ready) {
      setRecognition({ kind: 'error', message: handGate.message })
      setMessage(handGate.message)
      return
    }
    setRecognition(null)
    if (mode === 'attempt' || mode === 'identify') trackEvent('practice_started', { mode, target: captureTarget })
    let count = 3
    captureActiveRef.current = true
    setCapture({ phase: 'countdown', count, progress: 0, mode, target: captureTarget })
    countdownTimerRef.current = setInterval(() => {
      count -= 1
      if (count > 0) {
        setCapture({ phase: 'countdown', count, progress: 0, mode, target: captureTarget })
        return
      }
      clearInterval(countdownTimerRef.current)
      const startedAt = performance.now()
      captureSessionRef.current = { mode, target: captureTarget, frames: [], startedAt, lastSample: 0 }
      setCapture({ phase: 'recording', count: 0, progress: 0, mode, target: captureTarget })
      finishTimerRef.current = setTimeout(finishCapture, captureDuration + 120)
    }, 800)
  }

  const finishCapture = () => {
    captureActiveRef.current = false
    const session = captureSessionRef.current
    captureSessionRef.current = null
    setCapture({ phase: 'analyzing', count: 0, progress: 100, mode: session?.mode || null, target: session?.target || '' })
    if (!session) return setCapture({ phase: 'idle', count: 0, progress: 0, mode: null, target: '' })
    const quality = validateSequence(session.frames)
    if (!quality.valid) {
      setRecognition({ kind: 'error', message: quality.message })
      setCapture({ phase: 'idle', count: 0, progress: 0, mode: null, target: '' })
      return
    }

    if (session.mode === 'reference') {
      const currentReferences = templatesRef.current[session.target] || []
      const nextReferences = [...currentReferences, session.frames].slice(-maxReferences)
      setTemplates((current) => ({ ...current, [session.target]: nextReferences }))
      setRecognition({
        kind: 'reference',
        message: `${session.target} reference saved`,
        expectedHands: quality.expectedHands,
        referenceCount: nextReferences.length,
      })
    } else if (session.mode === 'identify') {
      const result = identifySignSequence(templatesRef.current, session.frames)
      const answersQuestion = result.identified && result.label === session.target
      setRecognition({ kind: 'identification', ...result, expectedLabel: session.target, answersQuestion })
      api('/practice/review-sign', {
        method: 'POST',
        body: JSON.stringify({ term: session.target, correct: Boolean(answersQuestion) }),
      }).catch(() => {})
      trackEvent('sign_identified', {
        identified: result.identified,
        label: result.label || 'unknown',
        score: result.score,
        answersQuestion,
        expectedLabel: session.target,
      })
    } else {
      const references = templatesRef.current[session.target] || []
      const result = references.length ? compareAgainstReferences(references, session.frames) : null
      const lastFrameWithFace = [...session.frames].reverse().find((f) => f.face?.length)
      const facialFeedback = lastFrameWithFace ? analyzeFacialExpressions(lastFrameWithFace.face) : null
      setRecognition(
        result ? { kind: 'result', ...result, facialFeedback } : { kind: 'error', message: 'Record a teacher reference first.' },
      )
      if (result) {
        api('/practice/review-sign', {
          method: 'POST',
          body: JSON.stringify({ term: session.target, correct: Boolean(result.correct) }),
        }).catch(() => {})
        trackEvent('sign_checked', { target: session.target, score: result.score, correct: result.correct })
      }
    }
    setLastFrames(session.frames || [])
    setCapture({ phase: 'idle', count: 0, progress: 0, mode: null, target: '' })
  }

  const clearReferences = (term) => {
    setTemplates((current) => ({ ...current, [term]: [] }))
    setRecognition(null)
  }

  const learnedTargets = targets.filter((item) => templates[item]?.length)
  const learnedSigns = learnedTargets.length
  const hasLearnedSigns = learnedSigns > 0
  const questionNumber = Math.max(1, learnedTargets.indexOf(target) + 1)
  const setupReferenceCount = templates[referenceTarget]?.length || 0
  const hasSetupReference = setupReferenceCount > 0
  const capturing = capture.phase !== 'idle'
  const handGate = getHandGate(hands)
  const canRecord = status === 'running' && handGate.ready && !capturing
  const mirrorClass = mirrored ? 'scale-x-[-1]' : ''

  const nextQuestion = () => {
    if (!learnedTargets.length) return
    const currentIndex = learnedTargets.indexOf(target)
    setTarget(learnedTargets[(currentIndex + 1) % learnedTargets.length])
    setRecognition(null)
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!practiceAccess?.unlocked || !areShortcutsEnabled() || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.matches('input, select, textarea, button, a, [contenteditable]')) return
      const key = event.key.toLowerCase()
      if (key === 'c') {
        if (status === 'running') stopCamera()
        else startCamera(selectedDevice)
      }
      if (key === 'm') setMirrored((value) => !value)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (accessState === 'loading') return <PageLoader label="Checking your Practice unlock…" />
  if (accessState === 'error') {
    return <ErrorState title="Practice access could not be checked." message={accessError} onRetry={loadPracticeAccess} />
  }
  if (!practiceAccess?.unlocked) {
    const completedLevels = practiceAccess?.completedLevels || 0
    const requiredLevel = practiceAccess?.requiredLevel || 5
    return (
      <div className="page-wrap">
        <PageHeader
          eyebrow="PRACTICE LOCKED"
          title="Complete any 5 levels first."
          copy="Pass any five level quizzes across any mix of lesson sessions. Easy and Hard levels both count toward unlocking Practice."
          action={
            <div className="rounded-full bg-[var(--yellow)] px-4 py-2 text-xs font-bold">
              {completedLevels}/{requiredLevel} levels complete
            </div>
          }
        />
        <section className="mx-auto mt-12 max-w-2xl rounded-[2.5rem] border border-black/7 bg-white p-8 text-center shadow-xl md:p-12">
          <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[var(--yellow)]">
            <LockKeyhole size={40} />
          </div>
          <h2 className="mt-7 font-display text-4xl font-bold tracking-[-.05em]">Finish any five lesson levels</h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[var(--muted)]">
            Combine completed levels from different courses or finish five Hard levels. Each passed quiz adds one to this total.
          </p>
          <div className="mt-7 h-3 overflow-hidden rounded-full bg-black/6">
            <div
              className="h-full rounded-full bg-[var(--coral)] transition-all"
              style={{ width: `${Math.min(100, (completedLevels / requiredLevel) * 100)}%` }}
            />
          </div>
          <p className="mt-3 text-xs font-bold text-[var(--muted)]">
            {practiceAccess?.remainingLevels || requiredLevel} more {practiceAccess?.remainingLevels === 1 ? 'level' : 'levels'} to unlock
          </p>
          <Link
            to={`/app/course/${practiceAccess?.recommendedSlug || 'everyday-greetings'}`}
            className="button button-dark mt-8 justify-center"
          >
            Continue learning <ArrowRight size={17} />
          </Link>
        </section>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <p className="sr-only">Camera practice. Press C to start or stop the camera, and M to mirror the preview.</p>
      <PageHeader
        eyebrow="ISL RECOGNITION COACH"
        title="Read the meaning. Sign the answer."
        copy="Ishare asks a meaning question without showing the answer. Perform the matching Indian Sign Language sign and the coach will tell you whether it recognized the right word."
        action={<div className="rounded-full bg-[var(--blue)] px-4 py-2 text-xs font-bold">Private · runs in browser</div>}
      />

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPracticeTab('solo')}
          className={`rounded-full px-4 py-2 text-xs font-bold transition ${
            practiceTab === 'solo' ? 'bg-[var(--dark-panel)] text-white shadow-xs' : 'bg-black/5 hover:bg-black/10'
          }`}
        >
          Solo Camera Practice
        </button>
        <button
          type="button"
          onClick={() => setPracticeTab('comparator')}
          className={`rounded-full px-4 py-2 text-xs font-bold transition ${
            practiceTab === 'comparator' ? 'bg-[var(--dark-panel)] text-white shadow-xs' : 'bg-black/5 hover:bg-black/10'
          }`}
        >
          Sign Performance Comparator
        </button>
        <button
          type="button"
          onClick={() => setPracticeTab('two-person')}
          className={`rounded-full px-4 py-2 text-xs font-bold transition ${
            practiceTab === 'two-person' ? 'bg-[var(--dark-panel)] text-white shadow-xs' : 'bg-black/5 hover:bg-black/10'
          }`}
        >
          Two-Person Practice Room
        </button>
      </div>

      {practiceTab === 'solo' && <OnboardingCoach mode="camera" />}

      {practiceTab === 'comparator' ? (
        <div className="mt-8">
          <SignPerformanceComparator
            term={target}
            recordedFrames={lastFrames}
            referenceFrames={templates[target]?.[0] || []}
            onClose={() => setPracticeTab('solo')}
            onRetry={() => {
              setPracticeTab('solo')
              beginCapture('attempt', target)
            }}
          />
        </div>
      ) : practiceTab === 'two-person' ? (
        <div className="mt-8">
          <TwoPersonPracticeRoom onClose={() => setPracticeTab('solo')} />
        </div>
      ) : (
        <>
          {signBackMode && (
            <div className="mt-10 mb-6">
              <SignBackAvatarPanel target={target} onStartCapture={() => beginCapture('test')} capturing={capture.phase !== 'idle'} />
            </div>
          )}

          <div className="mt-10 grid gap-6 xl:grid-cols-[1fr_360px]">
            <section className="overflow-hidden rounded-[2rem] bg-[var(--dark-panel)] p-3 shadow-xl">
              <div className={`grid gap-3 ${sideBySide ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
                {sideBySide && (
                  <div className="relative aspect-video min-h-[430px] overflow-hidden rounded-[1.5rem] bg-[#1a1f1b] border border-white/10 flex flex-col justify-center items-center p-2">
                    <div className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                      <span>Sign model: {target}</span>
                    </div>
                    <div className="h-full w-full flex items-center justify-center">
                      <SignVisual term={target} controls={true} showCaption={false} />
                    </div>
                  </div>
                )}
                <div className="camera-stage relative aspect-video min-h-[430px] overflow-hidden rounded-[1.5rem] bg-[#111411]">
                  <button
                    type="button"
                    onClick={() => setSideBySide((val) => !val)}
                    className={`absolute top-4 right-4 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                      sideBySide ? 'bg-[var(--lime)] text-[var(--ink)]' : 'bg-black/60 text-white hover:bg-black/80'
                    } backdrop-blur`}
                    title="Toggle side-by-side view with 3D avatar"
                  >
                    <Columns2 size={14} />
                    <span>{sideBySide ? 'Side-by-side ON' : 'Side-by-side view'}</span>
                  </button>
                  <video
                    ref={videoRef}
                    className={`h-full w-full object-cover ${mirrorClass} ${status === 'running' ? 'opacity-100' : 'opacity-0'}`}
                    playsInline
                    muted
                  />
                  <canvas
                    ref={canvasRef}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 h-full w-full ${mirrorClass}`}
                  />

                  {status !== 'running' && (
                    <div className="absolute inset-0 grid place-items-center">
                      <div className="max-w-sm px-6 text-center text-white">
                        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white/8">
                          {status === 'loading' ? (
                            <RefreshCcw size={32} className="animate-spin" />
                          ) : status === 'error' ? (
                            <AlertTriangle size={32} className="text-[var(--yellow-bright)]" />
                          ) : (
                            <CameraOff size={32} />
                          )}
                        </div>
                        <p className="mt-5 text-sm font-semibold leading-6 text-white/65">{message}</p>
                      </div>
                    </div>
                  )}

                  {status === 'running' && (
                    <>
                      <div className="pointer-events-none absolute inset-[10%] rounded-[3rem] border border-dashed border-white/35" />
                      <div
                        className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/55 px-3 py-2 text-xs font-bold text-white backdrop-blur"
                        role="status"
                        aria-live="polite"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${handGate.ready ? 'bg-[var(--lime)]' : hands > 2 ? 'bg-[var(--yellow)]' : 'bg-[var(--coral)]'}`}
                        />{' '}
                        {message}
                      </div>
                      {lighting === 'low' && (
                        <div className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-[var(--yellow)] px-3 py-2 text-xs font-bold text-[var(--ink)]">
                          <Lightbulb size={14} /> Add more light
                        </div>
                      )}
                      {hands > 2 && (
                        <div
                          className="absolute inset-x-4 top-16 flex items-center justify-center gap-2 rounded-2xl bg-[var(--yellow)] px-4 py-3 text-center text-xs font-bold text-[var(--ink)] shadow-xl"
                          role="alert"
                        >
                          <AlertTriangle size={17} /> Too many hands. Recording is disabled until only one signer is in frame.
                        </div>
                      )}
                    </>
                  )}

                  {capture.phase === 'countdown' && (
                    <div className="absolute inset-0 grid place-items-center bg-black/35 backdrop-blur-[2px]">
                      <div className="text-center text-white">
                        <p className="text-xs font-bold tracking-[.18em]">GET READY</p>
                        <p className="mt-1 font-display text-[8rem] font-bold leading-none">{capture.count}</p>
                        <p className="mt-3 text-sm font-semibold">
                          {capture.mode === 'identify'
                            ? 'Perform the sign that answers the question'
                            : `Record the correct ${capture.target} reference`}
                        </p>
                      </div>
                    </div>
                  )}
                  {capture.phase === 'recording' && (
                    <>
                      <div className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-bold text-white">
                        <CircleDot size={15} className="animate-pulse" /> RECORDING{' '}
                        {capture.mode === 'reference' ? 'REFERENCE' : capture.mode === 'identify' ? 'SIGN' : 'ATTEMPT'}
                      </div>
                      <div className="absolute inset-x-6 bottom-24 h-2 overflow-hidden rounded-full bg-white/25">
                        <div
                          className="h-full rounded-full bg-[var(--coral)] transition-[width]"
                          style={{ width: `${capture.progress}%` }}
                        />
                      </div>
                    </>
                  )}

                  <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-3">
                    {status === 'running' ? (
                      <button
                        disabled={capturing}
                        onClick={stopCamera}
                        className="grid h-14 w-14 place-items-center rounded-full bg-white text-[var(--ink)] shadow-xl disabled:opacity-40"
                        aria-label="Stop camera"
                      >
                        <CameraOff size={22} />
                      </button>
                    ) : (
                      <button
                        disabled={status === 'loading'}
                        onClick={() => startCamera()}
                        className="button button-on-dark disabled:opacity-60"
                      >
                        <Camera size={18} /> Start camera
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <aside className="space-y-5">
              <div className="rounded-[2rem] bg-[var(--yellow)] p-7">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">SIGN THE MEANING</p>
                  <span className="rounded-full bg-white/65 px-3 py-1 text-[10px] font-bold">
                    {hasLearnedSigns ? `${questionNumber}/${learnedSigns}` : 'SETUP NEEDED'}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-[-.04em]">{signPracticePrompts[target]}</h2>
                <p className="mt-3 text-sm leading-6 text-[var(--ink)]/60">
                  Answer using ISL. The word remains hidden until your sign has been checked.
                </p>
                {learnedSigns > 1 && (
                  <button
                    disabled={capturing}
                    onClick={nextQuestion}
                    className="button button-ghost mt-5 w-full justify-center disabled:opacity-40"
                  >
                    <RefreshCcw size={16} /> Skip question
                  </button>
                )}
              </div>

              <div className="rounded-[2rem] border border-black/7 bg-white p-6">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--lime)]">
                    <BrainCircuit size={21} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--muted)]">Automatic sign identification</p>
                    <h3 className="mt-0.5 font-display text-xl font-bold">
                      {hasLearnedSigns ? 'Ready for your answer' : 'Teacher setup required'}
                    </h3>
                  </div>
                </div>
                <p className="mt-4 text-xs leading-5 text-[var(--muted)]">
                  {hasLearnedSigns
                    ? 'Perform the sign that answers the question above. The coach checks both what it recognized and whether it matches the hidden answer.'
                    : 'A teacher or confident ISL signer must add a correct reference before the first question can be checked.'}
                </p>
                <div className="mt-5 grid gap-3">
                  <button
                    disabled={!canRecord || !hasLearnedSigns}
                    onClick={() => beginCapture('identify')}
                    className="button button-dark w-full justify-center disabled:opacity-40"
                  >
                    <Sparkles size={17} /> Sign my answer
                  </button>
                </div>
                <TeacherReferenceSetup
                  referenceTarget={referenceTarget}
                  setReferenceTarget={setReferenceTarget}
                  targets={targets}
                  hasSetupReference={hasSetupReference}
                  setupReferenceCount={setupReferenceCount}
                  canRecord={canRecord}
                  capturing={capturing}
                  onBeginCapture={beginCapture}
                  onClearReferences={clearReferences}
                />
              </div>

              {recognition && (
                <div className="space-y-2">
                  <RecognitionResult recognition={recognition} onNextQuestion={nextQuestion} canAdvance={learnedSigns > 1} />
                  <button
                    type="button"
                    onClick={() => setPracticeTab('comparator')}
                    className="button button-ghost w-full justify-center text-xs font-bold"
                  >
                    <Sparkles size={14} className="mr-1 inline text-[var(--green)]" /> Inspect Performance Breakdown
                  </button>
                </div>
              )}

              <div className="rounded-[2rem] border border-black/7 bg-white p-6">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--blue)]">
                    <Hand size={19} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--muted)]">Tracking quality</p>
                    <p className="font-display text-xl font-bold">
                      {handGate.ready
                        ? `${hands} ${hands === 1 ? 'hand' : 'hands'} · ${bodyTracked ? 'context ready' : modelMode === 'holistic' ? 'find face' : 'hands only'}`
                        : handGate.reason === 'too-many'
                          ? `${hands} hands · recording blocked`
                          : 'No hands · recording blocked'}
                    </p>
                  </div>
                </div>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-black/6">
                  <div
                    className={`h-full rounded-full transition-all ${handGate.ready ? 'bg-[var(--green)]' : 'bg-[var(--coral)]'}`}
                    style={{ width: `${handGate.ready ? Math.min(100, (hands / 2) * 70 + (bodyTracked ? 30 : 0)) : 100}%` }}
                  />
                </div>
                <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
                  Recording starts only when exactly one or two hands are visible. A third hand pauses the attempt.
                </p>
              </div>

              <div className="rounded-[2rem] border border-black/7 bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <MonitorUp size={16} /> Camera setup
                </div>
                {devices.length > 1 && (
                  <select
                    aria-label="Camera device"
                    className="field mt-3"
                    value={selectedDevice}
                    onChange={(event) => {
                      setSelectedDevice(event.target.value)
                      if (status === 'running') startCamera(event.target.value)
                    }}
                  >
                    {devices.map((device, index) => (
                      <option key={device.deviceId} value={device.deviceId}>
                        {device.label || `Camera ${index + 1}`}
                      </option>
                    ))}
                  </select>
                )}
                <label className="mt-4 flex items-center justify-between gap-4 text-xs font-semibold text-[var(--muted)]">
                  <span>Mirror preview</span>
                  <input
                    type="checkbox"
                    checked={mirrored}
                    onChange={(event) => setMirrored(event.target.checked)}
                    className="h-5 w-5 accent-[var(--coral)]"
                  />
                </label>
                <label className="mt-3 flex items-center justify-between gap-4 text-xs font-semibold text-[var(--muted)]">
                  <span>Side-by-side avatar guide</span>
                  <input
                    type="checkbox"
                    checked={sideBySide}
                    onChange={(event) => setSideBySide(event.target.checked)}
                    className="h-5 w-5 accent-[var(--coral)]"
                  />
                </label>
                <label className="mt-3 flex items-center justify-between gap-4 text-xs font-semibold text-[var(--muted)]">
                  <span>Sign-Back avatar mode</span>
                  <input
                    type="checkbox"
                    checked={signBackMode}
                    onChange={(event) => setSignBackMode(event.target.checked)}
                    className="h-5 w-5 accent-[var(--coral)]"
                  />
                </label>
              </div>

              <div className="rounded-2xl bg-[var(--blue)]/45 p-4 text-xs leading-5 text-[var(--ink)]/65">
                <Info size={16} className="mb-2" />
                <strong>Personalized matching, not universal translation.</strong> Face and pose context improve comparison when available;
                accuracy still depends on correct references and framing.
              </div>
              <button
                type="button"
                onClick={() => setContributeOpen(true)}
                className="button button-ghost mt-4 w-full justify-center text-xs"
              >
                <UploadCloud size={16} /> Contribute sign to review queue
              </button>
              <div className="flex items-center gap-3 px-2 text-xs text-[var(--muted)]">
                <ShieldCheck size={18} className="text-[var(--green)]" /> References and camera frames stay on this device.
              </div>
            </aside>
          </div>
        </>
      )}

      <ContributeSignModal open={contributeOpen} onClose={() => setContributeOpen(false)} recordedFrames={lastFrames} targetTerm={target} />
    </div>
  )
}
