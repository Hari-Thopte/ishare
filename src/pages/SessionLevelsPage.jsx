import { ArrowLeft, ArrowRight, Check, Flame, LockKeyhole, Sparkles, Star, Trophy } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorState, PageLoader } from '../components/AsyncState.jsx'
import { PageHeader } from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'

export function SessionLevelsPage() {
  const { slug } = useParams()
  const [data, setData] = useState(
    /** @type {{ session: import('../types.d.ts').LessonSummary | null, levels: import('../types.d.ts').LevelEntry[], progress: import('../types.d.ts').ProgressEntry[], sessionProgress: import('../types.d.ts').SessionProgressSummary[] }} */ ({
      session: null,
      levels: [],
      progress: [],
      sessionProgress: [],
    }),
  )
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [levelRange, setLevelRange] = useState('easy')

  const loadLevels = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [levelData, progressData] = await Promise.all([api(`/lessons/${slug}/levels`), api('/progress')])
      const sessionPath = progressData.sessionProgress.find((item) => item.sessionId === levelData.session.id)
      setLevelRange(sessionPath?.easyComplete || sessionPath?.hardCompletedLevels > 0 ? 'hard' : 'easy')
      setData({ ...levelData, progress: progressData.progress, sessionProgress: progressData.sessionProgress })
      setStatus('ready')
    } catch (loadError) {
      setError(loadError.message)
      setStatus('error')
    }
  }, [slug])

  useEffect(() => {
    loadLevels()
  }, [loadLevels])

  const records = useMemo(
    () => new Map(data.progress.filter((item) => item.sessionId === data.session?.id).map((item) => [item.level, item])),
    [data.progress, data.session?.id],
  )

  if (status === 'loading') return <PageLoader label="Building your 100-level path…" />
  if (status === 'error') return <ErrorState title="This level path could not be loaded." message={error} onRetry={loadLevels} />
  const session = data.session
  if (!session) return null

  const path = data.sessionProgress.find((item) => item.sessionId === session.id) || {
    completedLevels: 0,
    easyCompletedLevels: 0,
    hardCompletedLevels: 0,
    easyCurrentLevel: 1,
    hardCurrentLevel: 51,
    easyUnlockedLevel: 1,
    hardUnlockedLevel: 51,
    currentLevel: 1,
    unlockedLevel: 1,
    complete: false,
  }
  const selectedCurrentLevel =
    levelRange === 'easy' ? path.easyCurrentLevel || Math.min(path.currentLevel, 50) : path.hardCurrentLevel || 51
  const selectedCompletedLevels = levelRange === 'easy' ? path.easyCompletedLevels || 0 : path.hardCompletedLevels || 0
  const selectedUnlockedLevel = levelRange === 'easy' ? path.easyUnlockedLevel || 1 : path.hardUnlockedLevel || 51
  const current = data.levels[selectedCurrentLevel - 1] || data.levels[0]
  const percent = selectedCompletedLevels * 2
  const visibleLevels = data.levels.filter((level) => (levelRange === 'easy' ? level.level <= 50 : level.level > 50))

  return (
    <div className="page-wrap">
      <Link to="/app/learn" className="mb-7 inline-flex items-center gap-2 text-sm font-bold text-[var(--muted)] hover:text-[var(--ink)]">
        <ArrowLeft size={17} /> All sessions
      </Link>
      <PageHeader
        eyebrow={`${session.eyebrow} · 100 LEVEL PATH`}
        title={session.title}
        copy={`${session.description} Levels 1–50 build individual signs; levels 51–100 combine them into increasingly complex category sentences.`}
        action={
          <div className="rounded-full px-5 py-3 text-sm font-bold" style={{ background: session.color }}>
            {path.completedLevels}/100 complete
          </div>
        }
      />

      <section className="mt-9 overflow-hidden rounded-[2.2rem] bg-[var(--dark-panel)] text-white shadow-xl md:grid md:grid-cols-[1fr_280px]">
        <div className="p-7 md:p-9">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-[var(--lime-bright)]">
            <Sparkles size={16} /> Current challenge
          </div>
          <h2 className="mt-4 font-display text-5xl font-bold tracking-[-.06em]">Level {selectedCurrentLevel}</h2>
          <p className="mt-2 text-sm font-semibold text-white/55">
            {current.tier} · Pass {current.masteryScore}% · {current.questionCount} questions ·{' '}
            {current.contentMode === 'sentences' ? `${current.sentenceLength}-sign sentences` : `${current.studyItemCount} focused signs`} ·{' '}
            {current.challengeStyle}
          </p>
          <p className="mt-5 max-w-xl text-sm leading-6 text-white/60">{current.tierDescription}</p>
          <div className="mt-7 h-2.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[var(--lime)]" style={{ width: `${percent}%` }} />
          </div>
        </div>
        <div className="grid place-items-center border-t border-white/10 bg-white/5 p-7 md:border-l md:border-t-0">
          <div className="text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[var(--yellow)] text-[var(--ink)]">
              <Trophy size={30} />
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-[.12em] text-white/45">Reward</p>
            <p className="mt-1 font-display text-3xl font-bold">+{current.xpReward} XP</p>
            <Link to={`/app/lesson/${session.slug}/${selectedCurrentLevel}`} className="button button-on-dark mt-5">
              Play level {selectedCurrentLevel} <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <div
          className="mb-7 grid overflow-hidden rounded-[1.7rem] border border-black/7 bg-white p-1.5 sm:grid-cols-2"
          role="group"
          aria-label="Level difficulty"
        >
          <button
            type="button"
            aria-pressed={levelRange === 'easy'}
            onClick={() => setLevelRange('easy')}
            className={`rounded-[1.3rem] p-5 text-left transition ${levelRange === 'easy' ? 'bg-[var(--yellow)] shadow-sm' : 'hover:bg-black/[.035]'}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-[.14em] text-[var(--muted)]">Easy · Levels 1–50</span>
            <span className="mt-1 block font-display text-xl font-bold">Individual signs</span>
          </button>
          <button
            type="button"
            aria-pressed={levelRange === 'hard'}
            onClick={() => setLevelRange('hard')}
            className={`rounded-[1.3rem] p-5 text-left transition ${levelRange === 'hard' ? 'bg-[var(--purple)] shadow-sm' : 'hover:bg-[var(--purple)]/15'}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-[.14em] text-[var(--muted)]">Hard · Levels 51–100</span>
            <span className="mt-1 block font-display text-xl font-bold">Category sentences</span>
          </button>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">LEVEL MAP</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-.04em]">
              {levelRange === 'easy' ? 'Levels 1 to 50' : 'Levels 51 to 100'}
            </h2>
          </div>
          <div className="flex gap-4 text-[11px] font-bold text-[var(--muted)]">
            <span className="flex items-center gap-1.5">
              <Check size={13} /> Complete
            </span>
            <span className="flex items-center gap-1.5">
              <Flame size={13} /> Current
            </span>
            <span className="flex items-center gap-1.5">
              <LockKeyhole size={13} /> Locked
            </span>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-5 gap-2 sm:grid-cols-10 md:gap-3">
          {visibleLevels.map((level) => {
            const record = records.get(level.level)
            const complete = Boolean(record?.completed)
            const unlocked = level.level <= selectedUnlockedLevel || complete
            const currentLevel = level.level === selectedCurrentLevel && !complete
            const content = (
              <>
                <span className="text-[9px] font-bold opacity-55">{level.contentMode === 'sentences' ? 'SENT' : 'SIGN'}</span>
                <strong className="font-display text-lg">{level.level}</strong>
                {complete ? (
                  <Check size={13} />
                ) : currentLevel ? (
                  <Flame size={13} />
                ) : unlocked ? (
                  <Star size={12} />
                ) : (
                  <LockKeyhole size={12} />
                )}
              </>
            )
            const className = `grid aspect-square place-items-center rounded-2xl border text-center transition ${
              complete
                ? 'border-[var(--green)] bg-[var(--lime)]'
                : currentLevel
                  ? 'border-[var(--coral)] bg-[var(--coral)] text-white shadow-lg'
                  : unlocked
                    ? 'border-black/10 bg-white hover:-translate-y-1 hover:shadow-md'
                    : 'border-black/5 bg-black/[.035] text-black/25'
            }`
            return unlocked ? (
              <Link
                key={level.level}
                to={`/app/lesson/${session.slug}/${level.level}`}
                className={className}
                aria-label={`Level ${level.level}, ${complete ? 'complete' : currentLevel ? 'current' : 'unlocked'}, ${level.tier}`}
              >
                {content}
              </Link>
            ) : (
              <div key={level.level} className={className} aria-label={`Level ${level.level}, locked`}>
                {content}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
