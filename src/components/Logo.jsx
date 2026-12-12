import { Link } from 'react-router-dom'

const eagerVariants = new Set(['hero', 'loading', 'panel'])
const logoPlaybackRate = 1.5

function setLogoPlaybackRate(video) {
  if (!video) return
  video.defaultPlaybackRate = logoPlaybackRate
  video.playbackRate = logoPlaybackRate
}

export function AnimatedLogo({ variant = 'nav', className = '' }) {
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  return (
    <span className={`animated-logo animated-logo--${variant} ${className}`.trim()} role="img" aria-label="Ishare">
      <video
        ref={setLogoPlaybackRate}
        className="animated-logo__video"
        width="1440"
        height="1440"
        autoPlay={!reduceMotion}
        muted
        playsInline
        preload={eagerVariants.has(variant) ? 'auto' : 'metadata'}
        poster="/brand/ishare-logo-poster.png"
        controlsList="nodownload noplaybackrate nofullscreen"
        disablePictureInPicture
        aria-hidden="true"
        tabIndex={-1}
      >
        <source src="/brand/ishare-logo.webm" type="video/webm" />
        <source src="/brand/ishare-logo.mp4" type="video/mp4" />
      </video>
    </span>
  )
}

export function Logo({ variant = 'nav', className = '' }) {
  return (
    <Link to="/" className={`animated-logo-link ${className}`.trim()} aria-label="Ishare home">
      <AnimatedLogo variant={variant} />
    </Link>
  )
}
