import { Award, BookOpenCheck, CalendarDays, Check, Flame, Target, Trophy } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, PageLoader } from '../components/AsyncState.jsx'
import { PageHeader } from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'

const emptySummary = { completed: 0, total: 600, average: 0, attempts: 0, weeklyMastered: 0, masteryScore: 70, xp: 0, streak: 0 }

export function ProgressPage() {
  const [data, setData] = useState(
    /** @type {import('../types.d.ts').ProgressPageData} */ ({
      progress: [],
      sessionProgress: [],
      summary: emptySummary,
    }),
  )
  const [lessons, setLessons] = useState(/** @type {import('../types.d.ts').LessonSummary[]} */ ([]))
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  const loadProgress = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [progressData, lessonData] = await Promise.all([api('/progress'), api('/lessons')])
      setData(progressData)
      setLessons(lessonData.lessons)
      setStatus('ready')
    } catch (loadError) {
      setError(loadError.message)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    loadProgress()
  }, [loadProgress])

  if (status === 'loading') return <PageLoader label="Calculating your progress…" />
  if (status === 'error') return <ErrorState title="Your progress could not be loaded." message={error} onRetry={loadProgress} />

  const sessionById = new Map((data.sessionProgress || []).map((item) => [item.sessionId, item]))
  const percent = Math.round((data.summary.completed / data.summary.total) * 100) || 0
  const masteryProgressStyle = /** @type {import('react').CSSProperties} */ ({ '--value': percent })
  const nextMilestone = Math.min(data.summary.total, Math.max(10, Math.ceil((data.summary.completed + 1) / 10) * 10))
  const milestoneStart = Math.max(0, nextMilestone - 10)
  const milestoneProgress = Math.min(100, ((data.summary.completed - milestoneStart) / 10) * 100)

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="YOUR MOMENTUM"
        title="Small steps, visible progress."
        copy="Each category has 100 increasingly difficult levels. Every attempt, unlock, and XP reward stays visible."
      />
      <section className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={BookOpenCheck} label="Levels mastered" value={`${data.summary.completed}/${data.summary.total}`} tint="var(--blue)" />
        <Metric icon={Target} label="Best-score average" value={`${data.summary.average}%`} tint="var(--purple)" />
        <Metric icon={Flame} label="Current streak" value={`${data.summary.streak} days`} tint="var(--coral-soft)" />
        <Metric icon={Trophy} label="Total XP" value={data.summary.xp} tint="var(--yellow)" />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[.72fr_1.28fr]">
        <article className="rounded-[2.2rem] bg-[var(--dark-panel)] p-8 text-white">
          <p className="eyebrow !text-[var(--lime-bright)]">COURSE MASTERY</p>
          <div className="mt-8 grid place-items-center">
            <div className="big-progress" style={masteryProgressStyle}>
              <div>
                <strong>{percent}%</strong>
                <span>of 600 levels</span>
              </div>
            </div>
          </div>
          <p className="mt-7 text-center text-sm leading-6 text-white/55">
            {percent === 100
              ? 'All six 100-level courses mastered. Brilliant work.'
              : `${data.summary.total - data.summary.completed} levels remain across all sign sessions.`}
          </p>
          <p className="mt-3 text-center text-xs font-semibold text-white/40">
            {data.summary.attempts} total {data.summary.attempts === 1 ? 'attempt' : 'attempts'}
          </p>
        </article>
        <article className="rounded-[2.2rem] border border-black/7 bg-white p-7 md:p-9">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">COURSE HISTORY</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-[-.04em]">Your six learning paths</h2>
            </div>
            <CalendarDays size={23} className="text-[var(--muted)]" />
          </div>
          <div className="mt-7 space-y-3">
            {lessons.map((lesson) => {
              const record = sessionById.get(lesson.id)
              const state = record?.complete ? 'All levels mastered' : record?.attempts ? 'In progress' : 'Not started'
              const detail = record
                ? `${record.completedLevels}/100 complete · ${record.attempts} ${record.attempts === 1 ? 'attempt' : 'attempts'}`
                : 'Level 1 is ready'
              return (
                <Link
                  key={lesson.id}
                  to={`/app/course/${lesson.slug}`}
                  className="flex items-center gap-4 rounded-2xl bg-black/[.025] p-4 transition hover:bg-black/[.055]"
                >
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: lesson.color }}>
                    {record?.complete ? <Check size={19} /> : lesson.order}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{lesson.title}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {state} · {detail}
                    </p>
                  </div>
                  <span className="text-sm font-bold">{record ? `Level ${record.currentLevel}` : 'Level 1'}</span>
                </Link>
              )
            })}
          </div>
        </article>
      </section>

      <section className="mt-6 rounded-[2.2rem] bg-[var(--lime)] p-8 md:flex md:items-center md:justify-between md:p-10">
        <div className="flex items-center gap-5">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[var(--dark-panel)] text-[var(--yellow-bright)]">
            <Award size={30} />
          </div>
          <div>
            <p className="eyebrow">NEXT MILESTONE</p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-[-.04em]">Reach {nextMilestone} mastered levels</h2>
            <p className="mt-1 text-sm text-[var(--ink)]/55">You have completed {data.summary.completed} of 600 levels.</p>
          </div>
        </div>
        <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/60 md:mt-0 md:w-64">
          <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${milestoneProgress}%` }} />
        </div>
      </section>
    </div>
  )
}

function Metric({ icon: Icon, label, value, tint }) {
  return (
    <div className="rounded-[1.7rem] border border-black/7 bg-white p-5">
      <div className="flex items-center justify-between">
        <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: tint }}>
          <Icon size={19} />
        </div>
        <span className="text-[10px] font-bold tracking-[.14em] text-[var(--muted)]">{label.toUpperCase()}</span>
      </div>
      <p className="mt-6 font-display text-3xl font-bold tracking-[-.04em]">{value}</p>
    </div>
  )
}
