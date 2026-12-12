import { ArrowRight, BookOpen, CheckCircle2, Clock3, Flame, Trophy } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, PageLoader } from '../components/AsyncState.jsx'
import { PageHeader } from '../components/PageHeader.jsx'
import { SignVisual } from '../components/SignVisual.jsx'
import { AdaptiveReviewCard } from '../components/AdaptiveReviewCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'

export function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(
    /** @type {{ lessons: import('../types.d.ts').LessonSummary[], progress: import('../types.d.ts').ProgressEntry[], sessionProgress: import('../types.d.ts').SessionProgressSummary[], summary: import('../types.d.ts').ProgressSummaryStats | null }} */ ({
      lessons: [],
      progress: [],
      sessionProgress: [],
      summary: null,
    }),
  )
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [lessonsData, progressData] = await Promise.all([api('/lessons'), api('/progress')])
      setData({ lessons: lessonsData.lessons, ...progressData })
      setStatus('ready')
    } catch (loadError) {
      setError(loadError.message)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (status === 'loading') return <PageLoader />
  if (status === 'error') return <ErrorState message={error} onRetry={loadDashboard} />

  const sessionById = new Map((data.sessionProgress || []).map((item) => [item.sessionId, item]))
  const recommendedId = data.summary?.recommendedLessonId
  const nextLesson =
    data.lessons.find((lesson) => lesson.id === recommendedId) ||
    data.lessons.find((lesson) => !sessionById.get(lesson.id)?.complete) ||
    data.lessons[0]
  const recommendation = data.summary?.recommendations?.find((item) => item.lessonId === nextLesson?.id)
  const firstName = user?.name?.split(' ')[0] || 'learner'
  const weeklyMastered = data.summary?.weeklyMastered || 0
  const weeklyProgressStyle = /** @type {import('react').CSSProperties} */ ({
    '--progress': `${Math.min(360, (weeklyMastered / 3) * 360)}deg`,
  })

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="YOUR LEARNING SPACE"
        title={`Namaste, ${firstName}.`}
        copy="A little practice every day makes conversations feel possible."
        action={
          <div className="hidden rounded-full bg-white px-5 py-3 text-sm font-bold shadow-sm md:flex md:items-center md:gap-2">
            <Flame size={18} className="text-[var(--coral)]" /> {data.summary?.streak || 0} day streak
          </div>
        }
      />

      <section className="mt-10 grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
        <article className="relative min-h-[350px] overflow-hidden rounded-[2.2rem] bg-[var(--dark-panel)] p-7 text-white md:p-10">
          <div className="absolute -right-16 -top-20 h-80 w-80 rounded-full bg-[var(--coral)]" />
          <div className="absolute -bottom-32 right-32 h-72 w-72 rounded-full border-[48px] border-[var(--decor-yellow)]" />
          <div className="relative z-10 flex h-full flex-col justify-between">
            <div>
              <p className="eyebrow !text-[var(--lime-bright)]">CONTINUE WHERE YOU LEFT OFF</p>
              <h2 className="mt-4 max-w-xl font-display text-4xl font-bold leading-[.95] tracking-[-.05em] md:text-5xl">
                {nextLesson?.title}
              </h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-white/60">{recommendation?.reason || nextLesson?.description}</p>
            </div>
            {nextLesson && (
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link to={`/app/course/${nextLesson.slug}`} className="button button-on-dark">
                  {sessionById.get(nextLesson.id)?.attempts ? 'Keep practising' : 'Start course'} <ArrowRight size={18} />
                </Link>
                <span className="flex items-center gap-2 text-xs font-semibold text-white/55">
                  <Clock3 size={15} /> Level {sessionById.get(nextLesson.id)?.currentLevel || 1} of 100
                </span>
              </div>
            )}
          </div>
        </article>

        <article className="dashboard-goal-card rounded-[2.2rem] bg-[var(--dashboard-goal)] p-7 md:p-9">
          <div className="flex items-center justify-between">
            <p className="eyebrow">WEEKLY GOAL</p>
            <Trophy size={23} />
          </div>
          <div className="mt-7 grid place-items-center">
            <div className="progress-orbit" style={weeklyProgressStyle}>
              <div>
                <strong>{weeklyMastered}</strong>
                <span>of 3 mastered</span>
              </div>
            </div>
          </div>
          <p className="mt-6 text-center text-sm font-semibold text-[var(--dashboard-goal-ink)]/70">
            {weeklyMastered >= 3 ? 'Goal complete. Beautiful work!' : `${Math.max(0, 3 - weeklyMastered)} more to reach this week’s goal`}
          </p>
        </article>
      </section>

      <section className="dashboard-stats-grid mt-6 grid gap-4">
        <Stat
          icon={CheckCircle2}
          label="Levels mastered"
          value={`${data.summary?.completed || 0}/${data.summary?.total || 600}`}
          color="var(--blue)"
        />
        <Stat icon={Trophy} label="Experience points" value={data.summary?.xp || 0} color="var(--yellow)" />
        <Stat icon={BookOpen} label="Best-score average" value={`${data.summary?.average || 0}%`} color="var(--purple)" />
      </section>

      <div className="mt-8">
        <AdaptiveReviewCard />
      </div>

      <section className="mt-10">
        <div className="flex items-end justify-between">
          <div>
            <p className="eyebrow">YOUR PATH</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-.04em]">Next up</h2>
          </div>
          <Link to="/app/learn" className="text-sm font-bold text-[var(--muted)] hover:text-[var(--ink)]">
            View all lessons →
          </Link>
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {data.lessons.slice(0, 3).map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              complete={Boolean(sessionById.get(lesson.id)?.complete)}
              progress={sessionById.get(lesson.id)}
            />
          ))}
        </div>
      </section>
    </div>
  )
}

function Stat({ icon: Icon, label, value, color }) {
  return (
    <div className="dashboard-stat-card flex items-center gap-4 rounded-[1.5rem] border border-black/7 bg-white p-5">
      <div className="dashboard-stat-icon grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: color }}>
        <Icon size={21} />
      </div>
      <div className="dashboard-stat-copy min-w-0 flex-1">
        <p className="dashboard-stat-label text-xs font-semibold text-[var(--muted)]">{label}</p>
        <p className="mt-0.5 font-display text-2xl font-bold">{value}</p>
      </div>
    </div>
  )
}

export function LessonCard({ lesson, complete, progress }) {
  const status = complete
    ? 'All 100 levels mastered'
    : progress
      ? `${progress.completedLevels}/100 complete - Next level ${progress.currentLevel}`
      : 'Level 1 of 100'

  return (
    <Link
      to={`/app/course/${lesson.slug}`}
      className="group overflow-hidden rounded-[1.7rem] border border-black/7 bg-white transition hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative h-36 overflow-hidden p-5" style={{ background: lesson.color }}>
        <SignVisual term={lesson.words?.[0]?.term || 'Hello'} compact decorative />
        {complete && (
          <span className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-[var(--dark-panel)] text-white">
            <CheckCircle2 size={17} />
          </span>
        )}
      </div>
      <div className="p-5">
        <p className="text-[10px] font-bold tracking-[.15em] text-[var(--muted)]">{lesson.eyebrow} - 100 LEVELS</p>
        <h3 className="mt-2 font-display text-xl font-bold tracking-[-.03em]">{lesson.title}</h3>
        <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
          <span>{status}</span>
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  )
}
