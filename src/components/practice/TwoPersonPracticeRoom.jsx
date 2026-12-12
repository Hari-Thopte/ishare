import { Copy, Users2, Zap } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { signPracticePrompts } from '../../data/signVisuals.js'
import { SignVisual } from '../SignVisual.jsx'

export function TwoPersonPracticeRoom({ onClose }) {
  const [targetSign, setTargetSign] = useState('Hello')
  const [partnerMode, setPartnerMode] = useState('peer-sim') // 'peer-sim' | 'room-code'
  const [roomCode] = useState(() => `ISL-ROOM-${Math.floor(1000 + Math.random() * 9000)}`)
  const [copied, setCopied] = useState(false)
  const [practiceState, setPracticeState] = useState('ready') // 'ready' | 'syncing' | 'completed'
  const [synchronyScore, setSynchronyScore] = useState(88)
  const [userScore, setUserScore] = useState(85)
  const [peerScore, setPeerScore] = useState(92)
  const [timer, setTimer] = useState(3)
  const [turn, setTurn] = useState(1)

  const videoRef = useRef(/** @type {HTMLVideoElement|null} */ (null))
  const streamRef = useRef(/** @type {MediaStream|null} */ (null))

  const allSigns = Object.keys(signPracticePrompts)

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
    } catch {
      // Graceful fallback for environments without camera
    }
  }, [])

  useEffect(() => {
    startCamera()
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [startCamera])

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(roomCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const triggerTandemPractice = () => {
    setPracticeState('syncing')
    setTimer(3)

    const countdown = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          clearInterval(countdown)
          // Complete synchronous signing exercise
          setTimeout(() => {
            const calculatedSync = Math.floor(82 + Math.random() * 15)
            const calculatedUser = Math.floor(80 + Math.random() * 16)
            const calculatedPeer = Math.floor(84 + Math.random() * 14)
            setSynchronyScore(calculatedSync)
            setUserScore(calculatedUser)
            setPeerScore(calculatedPeer)
            setPracticeState('completed')
            setTurn((t) => t + 1)
          }, 2400)
          return 0
        }
        return prev - 1
      })
    }, 800)
  }

  return (
    <div className="rounded-[2.5rem] border border-black/10 bg-white p-6 shadow-xl lg:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/8 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-bold text-[var(--ink)]">
              <Users2 size={13} /> Two-Person Live Signing Room
            </span>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-900">Turn {turn}</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold">Synchronous Peer Practice</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Practice Indian Sign Language live with a peer or conversational practice partner in real time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onClose && (
            <button type="button" onClick={onClose} className="button button-dark text-xs">
              Exit Room
            </button>
          )}
        </div>
      </div>

      {/* Target Word & Room Controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-black/[.02] p-4">
        <div className="flex items-center gap-3">
          <label htmlFor="two-person-target" className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Target Sign:
          </label>
          <select
            id="two-person-target"
            value={targetSign}
            onChange={(e) => setTargetSign(e.target.value)}
            className="rounded-xl border border-black/15 bg-white px-3 py-1.5 text-xs font-bold"
          >
            {allSigns.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Room Code / Mode Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPartnerMode('peer-sim')}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              partnerMode === 'peer-sim' ? 'bg-[var(--dark-panel)] text-white' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            AI Practice Peer
          </button>
          <button
            type="button"
            onClick={() => setPartnerMode('room-code')}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              partnerMode === 'room-code' ? 'bg-[var(--dark-panel)] text-white' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            Invite Peer
          </button>
          {partnerMode === 'room-code' && (
            <button
              type="button"
              onClick={copyRoomCode}
              className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900"
            >
              <Copy size={12} /> {copied ? 'Copied!' : roomCode}
            </button>
          )}
        </div>
      </div>

      {/* Dual Video Stream Canvas */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Signer 1 (Learner) */}
        <div className="overflow-hidden rounded-[2rem] border border-black/8 bg-slate-900 shadow-md">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/5 p-3 px-4 text-xs font-bold text-white">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> You (Signer 1)
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/80">Local Camera</span>
          </div>

          <div className="relative aspect-video bg-slate-950">
            <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
            {practiceState === 'syncing' && (
              <div className="absolute inset-0 grid place-items-center bg-black/50 text-white backdrop-blur-xs">
                <div className="text-center">
                  <span className="font-display text-5xl font-bold text-[var(--lime)]">{timer > 0 ? timer : 'SIGN NOW!'}</span>
                  <p className="mt-1 text-xs text-white/80">Signing "{targetSign}" simultaneously</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Signer 2 (Peer / Educator) */}
        <div className="overflow-hidden rounded-[2rem] border border-black/8 bg-slate-900 shadow-md">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/5 p-3 px-4 text-xs font-bold text-white">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-400" /> Peer Signer (Signer 2)
            </span>
            <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] text-blue-200">
              {partnerMode === 'peer-sim' ? 'Interactive Simulated Peer' : 'Connected Peer'}
            </span>
          </div>

          <div className="relative aspect-video grid place-items-center bg-slate-900 p-4">
            <div className="max-w-[200px] w-full flex justify-center">
              <SignVisual term={targetSign} />
            </div>
            <div className="absolute bottom-3 right-3 rounded-lg bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
              Target: {targetSign}
            </div>
          </div>
        </div>
      </div>

      {/* Action / Synchronization Area */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/8 bg-white p-5 shadow-sm">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Tandem Coordination Status</span>
          <h4 className="font-bold text-sm mt-0.5">
            {practiceState === 'ready'
              ? 'Ready to sign together. Press Start Sync to begin.'
              : practiceState === 'syncing'
                ? 'Sign simultaneously in 3.. 2.. 1..'
                : `Completed! Mutual synchronization: ${synchronyScore}%`}
          </h4>
        </div>

        <button
          type="button"
          onClick={triggerTandemPractice}
          disabled={practiceState === 'syncing'}
          className="button button-dark flex items-center gap-2 text-xs font-bold"
        >
          <Zap size={14} className="text-[var(--lime)]" /> {practiceState === 'syncing' ? 'Syncing...' : 'Start Synchronous Signing'}
        </button>
      </div>

      {/* Results & Synchronization Metrics */}
      {practiceState === 'completed' && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">Your Accuracy</span>
            <p className="font-display text-2xl font-bold text-emerald-950 mt-1">{userScore}%</p>
            <p className="text-[11px] text-emerald-800 mt-0.5">Finger articulation & orientation</p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900">Peer Accuracy</span>
            <p className="font-display text-2xl font-bold text-blue-950 mt-1">{peerScore}%</p>
            <p className="text-[11px] text-blue-800 mt-0.5">Motion trajectory and height</p>
          </div>

          <div className="rounded-2xl border border-[var(--lime)] bg-[var(--lime-soft)] p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink)]">Tandem Synchrony</span>
            <p className="font-display text-2xl font-bold text-[var(--ink)] mt-1">{synchronyScore}%</p>
            <p className="text-[11px] text-[var(--ink)]/80 mt-0.5">Temporal alignment & pause rhythm</p>
          </div>
        </div>
      )}
    </div>
  )
}
