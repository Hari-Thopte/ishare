import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Hand,
  Lightbulb,
  Move,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Smile,
  UserCheck,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { OfficialSignVideo } from '../OfficialSignVideo.jsx'
import { analyzeSignPerformance } from '../../lib/signComparisonEngine.js'
import { getISLReference } from '../../data/islReferences.js'

export function SignPerformanceComparator({
  term = 'Hello',
  recordedFrames = /** @type {import('../../types.d.ts').ComparatorFrame[]} */ ([]),
  referenceFrames = /** @type {import('../../types.d.ts').ComparatorFrame[]} */ ([]),
  onClose = /** @type {(() => void)|undefined} */ (undefined),
  onRetry = /** @type {(() => void)|undefined} */ (undefined),
}) {
  const [playbackSpeed, setPlaybackSpeed] = useState(1) // 1, 0.5, 0.25
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [selectedDimension, setSelectedDimension] = useState('handShape')
  const canvasRef = useRef(/** @type {HTMLCanvasElement|null} */ (null))

  const analysis = useMemo(() => analyzeSignPerformance(recordedFrames, referenceFrames, term), [recordedFrames, referenceFrames, term])

  const totalFrames = recordedFrames.length || 1

  const ref = useMemo(() => getISLReference(term), [term])

  // Slow-motion playback animation loop
  useEffect(() => {
    if (!isPlaying || !recordedFrames.length) {
      return () => {}
    }
    const intervalMs = Math.round(75 / playbackSpeed)
    const timer = setInterval(() => {
      setCurrentFrameIndex((prev) => (prev + 1) % recordedFrames.length)
    }, intervalMs)
    return () => clearInterval(timer)
  }, [isPlaying, playbackSpeed, recordedFrames.length])

  // Draw learner skeleton on canvas for current frame
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !recordedFrames.length) return
    const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
    const frame = recordedFrames[currentFrameIndex] || recordedFrames[0]
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Draw background grid
    ctx.strokeStyle = 'rgba(0,0,0,0.05)'
    ctx.lineWidth = 1
    for (let x = 0; x < canvas.width; x += 30) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, canvas.height)
      ctx.stroke()
    }

    if (!frame) return

    // Draw pose landmarks (head, shoulders)
    if (frame.pose && frame.pose.length) {
      ctx.fillStyle = '#64748b'
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 2
      frame.pose.forEach(([x, y]) => {
        ctx.beginPath()
        ctx.arc(x * canvas.width, y * canvas.height, 4, 0, 2 * Math.PI)
        ctx.fill()
      })
    }

    // Draw hand skeleton
    if (frame.hands && frame.hands.length) {
      frame.hands.forEach((hand) => {
        const pts = hand.points || []
        ctx.fillStyle = '#10b981'
        ctx.strokeStyle = '#059669'
        ctx.lineWidth = 2
        pts.forEach(([x, y]) => {
          ctx.beginPath()
          ctx.arc(x * canvas.width, y * canvas.height, 3, 0, 2 * Math.PI)
          ctx.fill()
        })
      })
    }
  }, [currentFrameIndex, recordedFrames])

  const stepFrame = (delta) => {
    setIsPlaying(false)
    setCurrentFrameIndex((prev) => {
      const next = prev + delta
      if (next < 0) return recordedFrames.length - 1
      if (next >= recordedFrames.length) return 0
      return next
    })
  }

  const dimensionIcons = {
    handShape: Hand,
    orientation: RotateCcw,
    trajectory: Move,
    facialExpression: Smile,
    bodyPositioning: UserCheck,
  }

  const activeDim = analysis.dimensions[selectedDimension] || analysis.dimensions.handShape
  const ActiveIcon = dimensionIcons[selectedDimension] || Hand

  return (
    <div className="rounded-[2.5rem] border border-black/10 bg-white p-6 shadow-xl lg:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/8 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-bold text-[var(--ink)]">Sign Performance Comparison</span>
            <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-bold text-[var(--muted)]">Term: {term}</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold">Linguistic Differential Analysis</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Side-by-side comparison between your recorded gesture and the educator-verified gold standard.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Overall Match</span>
            <p className="font-display text-3xl font-bold text-[var(--green)]">{analysis.overallScore}%</p>
          </div>
          {onRetry && (
            <button type="button" onClick={onRetry} className="button button-ghost text-xs">
              <RotateCcw size={14} /> Re-record
            </button>
          )}
          {onClose && (
            <button type="button" onClick={onClose} className="button button-dark text-xs">
              Done
            </button>
          )}
        </div>
      </div>

      {/* Side-by-Side Visual Comparison Area */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Left: Learner's Recorded Motion */}
        <div className="rounded-[2rem] border border-black/8 bg-black/[.02] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Your Recorded Motion</h3>
            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-900">
              Frame {currentFrameIndex + 1} of {totalFrames}
            </span>
          </div>

          <div className="relative mt-4 aspect-video overflow-hidden rounded-2xl bg-slate-900 shadow-inner">
            <canvas ref={canvasRef} width={640} height={360} className="h-full w-full object-contain" />
            <div className="absolute bottom-3 left-3 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-mono font-bold text-white backdrop-blur-sm">
              Time: {((currentFrameIndex / totalFrames) * 3).toFixed(2)}s · {playbackSpeed}x Speed
            </div>
          </div>

          {/* Slow-Motion & Frame-by-Frame Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 shadow-sm">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="rounded-lg bg-black/5 p-2 hover:bg-black/10"
                aria-label={isPlaying ? 'Pause slow motion' : 'Play slow motion'}
              >
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button
                type="button"
                onClick={() => stepFrame(-1)}
                className="rounded-lg bg-black/5 p-2 hover:bg-black/10"
                aria-label="Previous frame"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => stepFrame(1)}
                className="rounded-lg bg-black/5 p-2 hover:bg-black/10"
                aria-label="Next frame"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {/* Speed Selector */}
            <div className="flex items-center gap-1">
              {[0.25, 0.5, 1].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    playbackSpeed === spd ? 'bg-[var(--dark-panel)] text-white' : 'bg-black/5 hover:bg-black/10'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            {/* Scrubber slider */}
            <input
              type="range"
              min={0}
              max={totalFrames - 1}
              value={currentFrameIndex}
              onChange={(e) => {
                setIsPlaying(false)
                setCurrentFrameIndex(Number(e.target.value))
              }}
              className="w-full mt-2 accent-[var(--ink)]"
              aria-label="Gesture timeline frame scrubber"
            />
          </div>
        </div>

        {/* Right: Educator-Approved Reference */}
        <div className="rounded-[2rem] border border-black/8 bg-black/[.02] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--green)]">Educator-Approved Reference</h3>
            <span className="flex items-center gap-1 rounded-full bg-[var(--lime)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink)]">
              <ShieldCheck size={12} /> ISLRTC Certified
            </span>
          </div>

          <div className="mt-4 aspect-video overflow-hidden rounded-2xl bg-white shadow-inner">
            <OfficialSignVideo
              term={term}
              resourceUrl={ref.resourceUrl}
              sourceName={ref.sourceName}
              reviewStatus={ref.educatorReviewStatus}
            />
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl bg-white p-3 text-xs text-[var(--muted)] shadow-sm">
            <span>
              Phase:{' '}
              {currentFrameIndex < totalFrames * 0.28
                ? 'Preparation (Onset)'
                : currentFrameIndex < totalFrames * 0.76
                  ? 'Stroke (Climax)'
                  : 'Retraction'}
            </span>
            <span className="font-semibold text-[var(--ink)]">Gold Standard Reference</span>
          </div>
        </div>
      </div>

      {/* 5-Point Linguistic Dimensional Breakdown */}
      <div className="mt-8">
        <h3 className="font-display text-lg font-bold">Linguistic Parameter Breakdown</h3>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          Inspect granular performance across all 5 formational dimensions of Indian Sign Language.
        </p>

        {/* Dimension Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries({
            handShape: 'Hand Shape',
            orientation: 'Orientation',
            trajectory: 'Movement Trajectory',
            facialExpression: 'Facial Expression (NMM)',
            bodyPositioning: 'Body Positioning',
          }).map(([key, label]) => {
            const dimScore = analysis.dimensions[key]?.score ?? 0
            const Icon = dimensionIcons[key] || Hand
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDimension(key)}
                className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
                  selectedDimension === key
                    ? 'bg-[var(--dark-panel)] text-white shadow-md'
                    : 'bg-black/5 text-[var(--ink)] hover:bg-black/10'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
                <span
                  className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${dimScore >= 80 ? 'bg-[var(--lime)] text-[var(--ink)]' : 'bg-amber-200 text-amber-900'}`}
                >
                  {dimScore}%
                </span>
              </button>
            )
          })}
        </div>

        {/* Selected Dimension Detail Card */}
        <div className="mt-4 rounded-[2rem] border border-black/8 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lime)] font-bold text-[var(--ink)]">
                <ActiveIcon size={24} />
              </div>
              <div>
                <h4 className="font-display text-lg font-bold capitalize">{selectedDimension.replace(/([A-Z])/g, ' $1')}</h4>
                <p className="text-xs text-[var(--muted)]">
                  Status: <strong className="text-[var(--ink)]">{activeDim.rating}</strong> ({activeDim.score}% match)
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-black/[.03] px-4 py-2 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Accuracy Metric</span>
              <p className="font-display text-xl font-bold">{activeDim.score} / 100</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-black/[.02] p-4 text-xs">
              <span className="font-bold text-[var(--muted)] uppercase tracking-wider text-[10px]">What was observed</span>
              <p className="mt-1 text-[var(--ink)] leading-relaxed">{activeDim.observation}</p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
              <span className="flex items-center gap-1 font-bold text-emerald-900 uppercase tracking-wider text-[10px]">
                <Lightbulb size={13} /> Educator Corrective Guidance
              </span>
              <p className="mt-1 text-emerald-950 font-medium leading-relaxed">{activeDim.correctiveAdvice}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Common Mistakes Identification Section */}
      <div className="mt-8">
        <div className="flex items-center gap-2">
          <AlertTriangle size={18} className="text-amber-600" />
          <h3 className="font-display text-lg font-bold">Identified Common Mistakes</h3>
        </div>
        <p className="mt-0.5 text-xs text-[var(--muted)]">Common learner pitfalls detected in your signing execution.</p>

        {analysis.commonMistakes.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-xs font-bold text-emerald-900">
            ✓ Excellent execution! No common learner mistakes detected in this recording.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {analysis.commonMistakes.map((mistake) => (
              <div key={mistake.id} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-amber-950">{mistake.name}</h4>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      mistake.severity === 'serious' ? 'bg-red-100 text-red-800' : 'bg-amber-200 text-amber-900'
                    }`}
                  >
                    {mistake.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs text-amber-900">{mistake.description}</p>
                <div className="mt-2.5 rounded-lg bg-white/80 p-2 text-[11px] font-medium text-[var(--ink)]">
                  <strong>Remedy:</strong> {mistake.remedy}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
