import { useEffect, useState } from 'react'
import { SignVisual } from './SignVisual.jsx'

export function SignSequenceVisual({
  signs,
  sentence,
  stepSeconds = 1.8,
  compact = false,
  hideLabels = false,
  accessibleLabel = '',
  decorative = false,
}) {
  const sequence = signs?.length ? signs : ['Hello']
  const [activeIndex, setActiveIndex] = useState(0)
  const [playback, setPlayback] = useState({ playing: true, speed: 1, replayNonce: 0 })

  useEffect(() => {
    setActiveIndex(0)
  }, [sentence, playback.replayNonce])

  useEffect(() => {
    if (sequence.length < 2 || !playback.playing) return undefined
    const timer = window.setInterval(
      () => {
        setActiveIndex((current) => (current + 1) % sequence.length)
      },
      Math.max(700, (stepSeconds * 1000) / playback.speed),
    )
    return () => window.clearInterval(timer)
  }, [playback.playing, playback.speed, sequence.length, stepSeconds])

  const activeSign = sequence[activeIndex]

  return (
    <div
      className={`sign-sequence-visual w-full ${compact ? 'sign-sequence-visual--compact' : ''}`}
      role={decorative ? undefined : 'group'}
      aria-label={
        decorative ? undefined : accessibleLabel || `Animated ISL sentence sequence for: ${sentence}. Sign order: ${sequence.join(', ')}.`
      }
      aria-hidden={decorative || undefined}
    >
      <SignVisual
        term={activeSign}
        compact={compact}
        showCaption={false}
        decorative
        cycleSeconds={stepSeconds}
        controls={!compact}
        onPlaybackChange={setPlayback}
      />
      {!hideLabels && (
        <>
          <div
            className={`mx-auto mt-3 flex max-w-xl flex-wrap justify-center gap-2 ${compact ? 'text-[9px]' : 'text-xs'}`}
            aria-hidden="true"
          >
            {sequence.map((sign, index) => (
              <span
                key={`${sign}-${index}`}
                className={`rounded-full px-3 py-1.5 font-bold transition ${index === activeIndex ? 'bg-[var(--dark-panel)] text-white' : 'bg-white/65 text-[var(--ink)]/55'}`}
              >
                {index + 1}. {sign}
              </span>
            ))}
          </div>
          <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-[.12em] text-[var(--ink)]/45" aria-hidden="true">
            {playback.playing ? 'Sentence sequence repeats automatically' : 'Sentence sequence paused'}
          </p>
        </>
      )}
    </div>
  )
}
