import { getSignVisual } from '../data/signVisuals.js'
import { useContentTranslation } from '../context/LanguageContext.jsx'
import { SignAvatar3D } from './SignAvatar3D.jsx'

export function SignVisual({
  term,
  compact = false,
  accessibleLabel = '',
  showCaption = true,
  decorative = false,
  cycleSeconds = /** @type {number|undefined} */ (undefined),
  controls = !compact && !decorative,
  onPlaybackChange = /** @type {((state: { playing: boolean, speed: number, replayNonce: number }) => void)|undefined} */ (undefined),
}) {
  const tr = useContentTranslation()
  const sign = getSignVisual(term)
  const localizedCue = tr(sign.cue)

  return (
    <div
      className={`sign-visual ${compact ? 'sign-visual--compact' : ''}`}
      role={decorative && !controls ? undefined : controls ? 'group' : 'img'}
      aria-label={decorative && !controls ? undefined : accessibleLabel || `${tr(term)}: ${localizedCue}`}
      aria-hidden={(decorative && !controls) || undefined}
    >
      <div className="sign-avatar-stage">
        <SignAvatar3D
          term={term}
          compact={compact}
          decorative={!controls}
          cycleSeconds={cycleSeconds}
          controls={controls}
          onPlaybackChange={onPlaybackChange}
        />
        <span className="sign-motion-label" aria-hidden="true">
          {tr(sign.motionLabel)}
        </span>
      </div>
      {!compact && showCaption && (
        <div className="sign-caption">
          <span>{tr('Rigged 3D signer simulation')}</span>
          <strong>{localizedCue}</strong>
        </div>
      )}
    </div>
  )
}
