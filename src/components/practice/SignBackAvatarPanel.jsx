import { Play, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { SignAvatar3D } from '../SignAvatar3D.jsx'

export function SignBackAvatarPanel({ target, onStartCapture, capturing }) {
  const [speed, setSpeed] = useState(1)
  const [playKey, setPlayKey] = useState(0)

  return (
    <div className="rounded-[2.25rem] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--lime-bright)] text-[var(--ink)]">
            <Sparkles size={18} />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold">Sign-Back Avatar Coach</h3>
            <p className="text-xs text-[var(--muted)]">Watch the avatar demonstrate, then sign it back to your camera</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 0.6 : 1))}
            className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-sunken)]"
            aria-label={`Toggle avatar speed: currently ${speed}x`}
          >
            {speed}x speed
          </button>
          <button
            type="button"
            onClick={() => setPlayKey((k) => k + 1)}
            className="rounded-xl border border-[var(--border)] p-2 text-[var(--ink)] hover:bg-[var(--surface-sunken)]"
            aria-label="Replay avatar sign"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-2xl bg-[var(--dark-panel)]">
        <SignAvatar3D key={`${target}-${playKey}`} term={target} controls={true} />
        <div className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
          Target: {target}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--muted)]">Observe handshape, movement trajectory, and facial grammar above.</p>
        <button
          type="button"
          disabled={capturing}
          onClick={onStartCapture}
          className="button button-accent flex items-center gap-2"
          aria-label={`Record your sign to match ${target}`}
        >
          <Play size={16} />
          {capturing ? 'Recording...' : 'Now Sign It Back'}
        </button>
      </div>
    </div>
  )
}
