import { Component, lazy, Suspense, useState } from 'react'
import { useContentTranslation } from '../context/LanguageContext.jsx'
import { getSignVisual } from '../data/signVisuals.js'

const RiggedSignAvatar3D = lazy(() => import('./RiggedSignAvatar3D.jsx').then((module) => ({ default: module.RiggedSignAvatar3D })))

const relaxed = {
  left: { elbow: [132, 270], wrist: [142, 344], angle: -8 },
  right: { elbow: [268, 270], wrist: [258, 344], angle: 8 },
}

const poses = {
  center: { right: { elbow: [278, 232], wrist: [220, 238], angle: -78 } },
  raised: { right: { elbow: [276, 184], wrist: [248, 78], angle: -16 } },
  'face-side': { right: { elbow: [292, 204], wrist: [282, 120], angle: -8 } },
  mouth: { right: { elbow: [274, 222], wrist: [233, 137], angle: -28 } },
  temple: { right: { elbow: [273, 190], wrist: [248, 93], angle: -18 } },
  chin: { right: { elbow: [270, 220], wrist: [226, 153], angle: -34 } },
  stacked: {
    left: { elbow: [142, 238], wrist: [190, 254], angle: 76 },
    right: { elbow: [258, 220], wrist: [207, 225], angle: -76 },
  },
  apart: {
    left: { elbow: [122, 218], wrist: [88, 203], angle: -82 },
    right: { elbow: [278, 218], wrist: [312, 203], angle: 82 },
  },
  chest: { right: { elbow: [278, 235], wrist: [211, 210], angle: -70 } },
  body: { right: { elbow: [276, 270], wrist: [210, 290], angle: -105 } },
}

export function SignAvatar3D({
  term,
  compact = false,
  decorative = false,
  cycleSeconds = /** @type {number|undefined} */ (undefined),
  controls = !compact && !decorative,
  onPlaybackChange = /** @type {((state: { playing: boolean, speed: number, replayNonce: number }) => void)|undefined} */ (undefined),
}) {
  const tr = useContentTranslation()
  const [load3D, setLoad3D] = useState(!decorative || controls)
  if (!load3D || typeof window === 'undefined' || !window.WebGLRenderingContext) {
    return (
      <div className="relative h-full w-full">
        <SvgSignAvatar3D term={term} compact={compact} decorative={decorative} />
        {decorative && !load3D && !compact && (
          <button
            type="button"
            onClick={() => setLoad3D(true)}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white shadow backdrop-blur transition hover:bg-black/80"
          >
            {tr('Load 3D model')}
          </button>
        )}
      </div>
    )
  }
  return (
    <AvatarModelErrorBoundary fallback={<AvatarUnavailableState compact={compact} decorative={decorative} />}>
      <Suspense fallback={<AvatarLoadingState compact={compact} decorative={decorative} />}>
        <RiggedSignAvatar3D
          term={term}
          compact={compact}
          decorative={decorative}
          cycleSeconds={cycleSeconds}
          controls={controls}
          onPlaybackChange={onPlaybackChange}
        />
      </Suspense>
    </AvatarModelErrorBoundary>
  )
}

function AvatarUnavailableState({ compact = false, decorative = false }) {
  return (
    <div
      className={`sign-avatar-3d sign-avatar-3d--webgl sign-avatar-3d--loading ${compact ? 'sign-avatar-3d--compact' : ''}`}
      role={decorative ? undefined : 'alert'}
      aria-hidden={decorative || undefined}
    >
      <span className="sign-avatar-loading-label">{compact ? '3D signer unavailable' : '3D signer unavailable — reload to retry'}</span>
    </div>
  )
}

function AvatarLoadingState({ compact = false, decorative = false }) {
  return (
    <div
      className={`sign-avatar-3d sign-avatar-3d--webgl sign-avatar-3d--loading ${compact ? 'sign-avatar-3d--compact' : ''}`}
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : 'Loading the imported 3D signer'}
      aria-hidden={decorative || undefined}
    >
      <span className="sign-avatar-loading-spinner" aria-hidden="true" />
      {!compact && <span className="sign-avatar-loading-label">Loading 3D signer…</span>}
    </div>
  )
}

class AvatarModelErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    /* Keep a neutral status visible instead of swapping to a different avatar. */
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function SvgSignAvatar3D({ term, compact = false, decorative = false }) {
  const sign = getSignVisual(term)
  const pose = buildPose(sign)
  const focus = getHandFocus(sign.motion)
  const label = `Animated full-body signer guide for ${term}. ${sign.cue}`

  return (
    <svg
      className={`sign-avatar-3d motion-${sign.motion} ${compact ? 'sign-avatar-3d--compact' : ''}`}
      viewBox="0 0 400 520"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    >
      <defs>
        <linearGradient id="avatar-skin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9ad83" />
          <stop offset="0.52" stopColor="#c97e58" />
          <stop offset="1" stopColor="#9e593e" />
        </linearGradient>
        <linearGradient id="avatar-shirt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f9d91" />
          <stop offset="0.55" stopColor="#237167" />
          <stop offset="1" stopColor="#174b47" />
        </linearGradient>
        <linearGradient id="avatar-trousers" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#334a66" />
          <stop offset="1" stopColor="#182438" />
        </linearGradient>
        <radialGradient id="avatar-stage" cx="45%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.18" />
        </radialGradient>
        <filter id="avatar-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="13" stdDeviation="11" floodColor="#29312d" floodOpacity="0.2" />
        </filter>
        <filter id="avatar-soft-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#29312d" floodOpacity="0.22" />
        </filter>
        <marker
          id="avatar-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="12"
          markerHeight="12"
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#e74f4f" />
        </marker>
      </defs>

      <ellipse cx="200" cy="477" rx="105" ry="18" fill="#25302b" opacity="0.15" />
      <ellipse cx="200" cy="255" rx="183" ry="238" fill="url(#avatar-stage)" />

      <g filter="url(#avatar-shadow)">
        <path d="M170 325 L194 325 L186 454 Q173 469 151 455 L160 341 Z" fill="url(#avatar-trousers)" />
        <path d="M206 325 L230 325 L240 454 Q220 469 206 454 L203 342 Z" fill="url(#avatar-trousers)" />
        <path d="M145 451 Q168 443 189 454 L186 472 L137 472 Q132 461 145 451Z" fill="#18211f" />
        <path d="M211 454 Q231 443 248 454 Q260 462 255 472 L207 472 Z" fill="#18211f" />

        <path d="M152 177 Q200 157 248 177 L259 321 Q232 346 200 347 Q168 346 141 321 Z" fill="url(#avatar-shirt)" />
        <path d="M198 180 L198 326" stroke="#d9f3eb" strokeOpacity="0.23" strokeWidth="3" />
        <path d="M185 181 Q200 199 215 181" fill="none" stroke="#d9f3eb" strokeOpacity="0.55" strokeWidth="5" />
        <circle cx="211" cy="219" r="3" fill="#d9f3eb" opacity="0.55" />
        <circle cx="211" cy="248" r="3" fill="#d9f3eb" opacity="0.55" />

        <g className="sign-avatar-arm sign-avatar-arm--left" style={{ transformOrigin: '154px 190px' }}>
          <Arm side="left" pose={pose.left} shape={sign.supportHandShape || 'open'} active={Boolean(sign.supportHandShape)} />
        </g>
        <g className="sign-avatar-arm sign-avatar-arm--right" style={{ transformOrigin: '246px 190px' }}>
          <Arm side="right" pose={pose.right} shape={sign.handShape} active />
        </g>

        <rect x="185" y="147" width="30" height="36" rx="14" fill="url(#avatar-skin)" />
        <ellipse cx="200" cy="108" rx="48" ry="57" fill="url(#avatar-skin)" />
        <ellipse cx="151" cy="111" rx="8" ry="14" fill="#b96d4b" />
        <ellipse cx="249" cy="111" rx="8" ry="14" fill="#b96d4b" />
        <path d="M154 101 Q149 53 184 43 Q225 30 247 72 Q252 82 248 101 Q232 75 214 75 Q189 79 173 67 Q165 84 154 101Z" fill="#25211f" />
        <path d="M173 103 Q184 96 194 103" fill="none" stroke="#3a2923" strokeWidth="4" strokeLinecap="round" />
        <path d="M207 103 Q218 96 228 103" fill="none" stroke="#3a2923" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="184" cy="109" rx="4" ry="5" fill="#211f1d" />
        <ellipse cx="218" cy="109" rx="4" ry="5" fill="#211f1d" />
        <path d="M202 111 Q197 126 204 128" fill="none" stroke="#9b573d" strokeWidth="3" strokeLinecap="round" />
        <path d="M183 139 Q201 151 220 137" fill="none" stroke="#783b35" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="174" cy="126" rx="10" ry="6" fill="#e98f79" opacity="0.26" />
        <ellipse cx="228" cy="126" rx="10" ry="6" fill="#e98f79" opacity="0.26" />
      </g>

      {sign.motion !== 'still' && (
        <g className="sign-avatar-motion-mark" aria-hidden="true">
          <path
            className="sign-avatar-motion-path"
            d={motionPath(sign.placement, sign.motion)}
            fill="none"
            stroke="#e74f4f"
            strokeWidth="6"
            strokeLinecap="round"
            markerEnd="url(#avatar-arrow)"
          />
          <circle cx="0" cy="0" r="5" fill="#f56f5c">
            <animateMotion dur="1.5s" repeatCount="indefinite" path={motionPath(sign.placement, sign.motion)} />
          </circle>
        </g>
      )}

      {!compact && <HandFocus sign={sign} focus={focus} />}
    </svg>
  )
}

function buildPose(sign) {
  const selected = poses[sign.placement] || poses.center
  const pose = {
    left: { ...relaxed.left, ...(selected.left || {}) },
    right: { ...relaxed.right, ...(selected.right || {}) },
  }

  if (sign.supportHandShape && sign.placement === 'center') {
    pose.left = { elbow: [140, 232], wrist: [190, 239], angle: 76 }
  }

  return pose
}

function Arm({ side, pose, shape, active }) {
  const shoulder = side === 'left' ? [154, 190] : [246, 190]
  const sleeveColor = side === 'left' ? '#2d7f75' : '#20685f'

  return (
    <>
      <line
        x1={shoulder[0]}
        y1={shoulder[1]}
        x2={pose.elbow[0]}
        y2={pose.elbow[1]}
        stroke={sleeveColor}
        strokeWidth="31"
        strokeLinecap="round"
      />
      <line
        x1={pose.elbow[0]}
        y1={pose.elbow[1]}
        x2={pose.wrist[0]}
        y2={pose.wrist[1]}
        stroke="url(#avatar-skin)"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <Hand
        x={pose.wrist[0]}
        y={pose.wrist[1]}
        angle={pose.angle}
        shape={active ? shape : 'relaxed'}
        mirrored={side === 'left'}
        scale={active ? 1.28 : 1.12}
      />
    </>
  )
}

function Hand({ x, y, angle, shape, mirrored = false, scale = 1, opacity = 1, className = '' }) {
  const transform = `translate(${x} ${y}) rotate(${angle}) scale(${mirrored ? -scale : scale} ${scale})`
  const fingers = handFingers[shape] || handFingers.open

  return (
    <g className={`sign-avatar-hand ${className}`} transform={transform} filter="url(#avatar-soft-shadow)" opacity={opacity}>
      <rect x="-11" y="-10" width="25" height="30" rx="11" fill="url(#avatar-skin)" />
      {fingers.map((finger, index) => (
        <line
          key={`${shape}-${index}`}
          x1={finger[0]}
          y1={finger[1]}
          x2={finger[2]}
          y2={finger[3]}
          stroke="url(#avatar-skin)"
          strokeWidth={finger[4] || 7}
          strokeLinecap="round"
        />
      ))}
      {shape === 'fist' && [0, 1, 2, 3].map((index) => <circle key={index} cx={-6 + index * 6} cy="-10" r="4" fill="#d98c65" />)}
    </g>
  )
}

function HandFocus({ sign, focus }) {
  const isStill = sign.motion === 'still'

  return (
    <g className="sign-avatar-hand-focus" aria-hidden="true">
      <rect x="12" y="18" width="146" height="174" rx="25" fill="#fffdf6" stroke="#20241f" strokeOpacity="0.12" strokeWidth="2" />
      <text x="30" y="43" fill="#20241f" fontSize="11" fontWeight="900" letterSpacing="1.5">
        HAND FOCUS
      </text>
      <text x="30" y="60" fill="#4f554e" fontSize="9" fontWeight="800">
        {handShapeLabels[sign.handShape] || 'HANDSHAPE'}
      </text>

      {!isStill && (
        <>
          <Hand
            x={focus.start[0]}
            y={focus.start[1]}
            angle={focus.start[2]}
            shape={sign.handShape}
            scale={1.7}
            opacity={0.28}
            className="sign-avatar-focus-start"
          />
          <path
            className="sign-avatar-focus-path"
            d={focus.path}
            fill="none"
            stroke="#e74f4f"
            strokeWidth="5"
            strokeLinecap="round"
            markerEnd="url(#avatar-arrow)"
          />
        </>
      )}

      <Hand x={focus.end[0]} y={focus.end[1]} angle={focus.end[2]} shape={sign.handShape} scale={1.7} className="sign-avatar-focus-end" />

      {sign.supportHandShape && (
        <Hand x="49" y="146" angle="72" shape={sign.supportHandShape} mirrored scale={1.12} className="sign-avatar-focus-support" />
      )}

      <circle cx="27" cy="178" r="5" fill="#c97e58" opacity="0.3" />
      <text x="38" y="181" fill="#4f554e" fontSize="8.5" fontWeight="800">
        {isStill ? 'HOLD THIS SHAPE' : 'FADED START · SOLID END'}
      </text>
    </g>
  )
}

const handFingers = {
  relaxed: [
    [-5, -5, -9, -19],
    [1, -7, 0, -22],
    [7, -6, 9, -19],
  ],
  open: [
    [-8, -5, -15, -27],
    [-3, -9, -6, -35],
    [3, -9, 3, -38],
    [9, -7, 12, -34],
    [13, 0, 24, -17],
  ],
  flat: [
    [-7, -7, -10, -33],
    [-1, -9, -2, -37],
    [5, -9, 6, -36],
    [11, -6, 13, -31],
    [13, 2, 24, -15],
  ],
  point: [
    [1, -8, 1, -39],
    [11, 1, 23, -14],
  ],
  two: [
    [-3, -8, -8, -37],
    [5, -8, 10, -36],
    [12, 1, 23, -13],
  ],
  pinch: [
    [0, -7, 5, -27],
    [12, 2, 8, -22],
  ],
  gathered: [
    [-5, -5, 2, -23],
    [1, -7, 4, -25],
    [7, -5, 6, -23],
    [13, 1, 8, -20],
  ],
  thumb: [
    [2, -6, 3, -21],
    [13, 1, 29, -8],
  ],
  fist: [[13, 3, 24, -8]],
}

const handShapeLabels = {
  open: 'OPEN PALM · 5 FINGERS',
  flat: 'FLAT HAND · FINGERS TOGETHER',
  point: 'INDEX FINGER EXTENDED',
  two: 'TWO FINGERS EXTENDED',
  pinch: 'THUMB + FINGER',
  gathered: 'FINGERTIPS GATHERED',
  thumb: 'THUMB EXTENDED',
  fist: 'CLOSED / CURVED HAND',
}

function getHandFocus(motion) {
  const focuses = {
    wave: { start: [53, 136, -18], end: [107, 136, 18], path: 'M 48 83 Q 80 64 116 83' },
    lift: { start: [86, 150, 0], end: [86, 101, 0], path: 'M 128 148 L 128 90' },
    outward: { start: [51, 145, -15], end: [108, 110, 12], path: 'M 45 154 Q 82 138 123 95' },
    tap: { start: [111, 132, 0], end: [78, 132, 0], path: 'M 125 104 L 75 104' },
    'to-mouth': { start: [112, 148, 12], end: [75, 111, -12], path: 'M 127 154 Q 100 125 70 95' },
    'lift-together': { start: [92, 150, 0], end: [92, 105, 0], path: 'M 130 150 L 130 98' },
    press: { start: [116, 134, 0], end: [84, 134, 0], path: 'M 130 102 L 82 102' },
    link: { start: [55, 140, -22], end: [105, 125, 20], path: 'M 46 105 Q 82 84 119 105' },
    'two-out': { start: [79, 132, 0], end: [116, 132, 0], path: 'M 76 92 L 128 92' },
    'to-body': { start: [116, 143, 0], end: [80, 122, -10], path: 'M 128 150 L 78 111' },
    turn: { start: [84, 132, -32], end: [84, 132, 30], path: 'M 51 124 A 36 33 0 1 1 116 124' },
    'tap-down': { start: [88, 105, 0], end: [88, 148, 0], path: 'M 128 96 L 128 154' },
    alternate: { start: [55, 145, -10], end: [109, 108, 12], path: 'M 47 151 Q 84 122 123 94' },
    still: { start: [85, 132, 0], end: [85, 132, 0], path: '' },
  }

  return focuses[motion] || focuses.tap
}

function motionPath(placement, motion) {
  const origin = {
    raised: [248, 72],
    'face-side': [282, 113],
    mouth: [234, 131],
    temple: [248, 87],
    chin: [226, 147],
    stacked: [210, 218],
    apart: [315, 197],
    chest: [210, 204],
    body: [210, 284],
    center: [220, 232],
  }[placement] || [220, 232]
  const [x, y] = origin

  if (motion === 'wave' || motion === 'alternate') return `M ${x - 24} ${y - 18} Q ${x} ${y - 38} ${x + 24} ${y - 18}`
  if (motion === 'lift' || motion === 'lift-together') return `M ${x} ${y + 24} L ${x} ${y - 30}`
  if (motion === 'outward' || motion === 'two-out') return `M ${x - 28} ${y + 12} L ${x + 28} ${y - 14}`
  if (motion === 'to-mouth' || motion === 'to-body') return `M ${x + 35} ${y + 22} L ${x} ${y}`
  if (motion === 'turn' || motion === 'link') return `M ${x - 23} ${y} A 23 23 0 1 1 ${x + 18} ${y + 14}`
  if (motion === 'tap-down') return `M ${x} ${y - 24} L ${x} ${y + 22}`
  if (motion === 'press') return `M ${x + 28} ${y} L ${x} ${y}`
  return `M ${x + 18} ${y} L ${x - 12} ${y}`
}
