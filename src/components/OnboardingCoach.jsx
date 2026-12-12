import { Camera, Compass, Eye, HelpCircle, RotateCcw, Sparkles, X } from 'lucide-react'
import { useState } from 'react'

const COACH_CONFIG = {
  '3d': {
    title: '3D signer guide',
    subtitle: 'Quick tips for studying handshape and motion',
    icon: Compass,
    tips: [
      { label: 'Orbit and zoom', detail: 'Drag the 3D view to inspect finger angles, or use Zoom In and Reset view.' },
      { label: 'Mirror view', detail: 'Turn on Mirror to copy signs from your own perspective.' },
      { label: 'Slow and loop', detail: 'Use Slow or Loop to repeat tricky transitions before the quiz.' },
    ],
  },
  camera: {
    title: 'Camera coaching guide',
    subtitle: 'Set up your space for reliable on-device tracking',
    icon: Camera,
    tips: [
      { label: 'Frame upper body', detail: 'Keep your shoulders, face, and hands visible inside the camera frame.' },
      { label: 'Use front light', detail: 'Face a window or lamp so your hands stay clear against the background.' },
      { label: 'Hold through countdown', detail: 'Press Start camera or C, wait for 3-2-1, then sign steadily.' },
    ],
  },
}

/**
 * Dismissible onboarding coach for 3D avatar controls and camera practice.
 * @param {{ mode: '3d' | 'camera', storageKey?: string }} props
 */
export function OnboardingCoach({ mode, storageKey = `ishare_onboarding_${mode}_v1` }) {
  const config = COACH_CONFIG[mode]
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(storageKey) === 'dismissed'
  })

  if (!config) return null
  const Icon = config.icon

  const dismiss = () => {
    setDismissed(true)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(storageKey, 'dismissed')
    }
  }

  const reopen = () => {
    setDismissed(false)
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(storageKey)
    }
  }

  if (dismissed) {
    return (
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={reopen}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-black/25 hover:text-[var(--ink)]"
        >
          <HelpCircle size={14} aria-hidden="true" />
          <span>{config.title}</span>
        </button>
      </div>
    )
  }

  return (
    <section
      aria-label={config.title}
      className="mt-5 rounded-[1.75rem] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--yellow)] text-[var(--ink)]">
            <Icon size={18} aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold tracking-[-.02em] text-[var(--ink)]">{config.title}</h2>
            <p className="text-xs text-[var(--muted)]">{config.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={`Dismiss ${config.title}`}
          className="inline-flex items-center gap-1 rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-[var(--muted)] transition hover:border-black/25 hover:text-[var(--ink)]"
        >
          <X size={14} aria-hidden="true" />
          <span>Got it</span>
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {config.tips.map((tip, index) => {
          const TipIcon = index === 0 ? Eye : index === 1 ? Sparkles : RotateCcw
          return (
            <div key={tip.label} className="rounded-2xl border border-black/6 bg-black/[.02] p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                <TipIcon size={14} aria-hidden="true" />
                <span>{tip.label}</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">{tip.detail}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
