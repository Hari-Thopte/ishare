import { Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ErrorState, PageLoader } from '../components/AsyncState.jsx'
import { PageHeader } from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'
import { LessonCard } from './DashboardPage.jsx'

export function LearnPage() {
  const [lessons, setLessons] = useState(/** @type {import('../types.d.ts').LessonSummary[]} */ ([]))
  const [sessionProgress, setSessionProgress] = useState(/** @type {import('../types.d.ts').SessionProgressSummary[]} */ ([]))
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('All')
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  const loadLessons = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [lessonData, progressData] = await Promise.all([api('/lessons'), api('/progress')])
      setLessons(lessonData.lessons)
      setSessionProgress(progressData.sessionProgress || [])
      setStatus('ready')
    } catch (loadError) {
      setError(loadError.message)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    loadLessons()
  }, [loadLessons])

  const progressById = useMemo(() => new Map(sessionProgress.map((item) => [item.sessionId, item])), [sessionProgress])
  const filtered = useMemo(
    () =>
      lessons.filter(
        (lesson) =>
          (level === 'All' || lesson.level === level) &&
          `${lesson.title} ${lesson.description}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [lessons, level, query],
  )

  if (status === 'loading') return <PageLoader label="Loading the curriculum…" />
  if (status === 'error') return <ErrorState title="The curriculum is unavailable." message={error} onRetry={loadLessons} />

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="CURRICULUM"
        title="Learn at your pace."
        copy="Master every sign with a focused recall check, then revisit lessons whenever your score can improve."
      />
      <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block max-w-md flex-1">
          <span className="sr-only">Search lessons</span>
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="field !m-0 !pl-11"
            placeholder="Search lessons"
          />
        </label>
        <div className="flex rounded-2xl bg-black/5 p-1" aria-label="Filter lessons by level">
          {['All', 'Beginner', 'Elementary'].map((item) => (
            <button
              key={item}
              aria-pressed={level === item}
              onClick={() => setLevel(item)}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${level === item ? 'bg-white shadow-sm' : 'text-[var(--muted)]'}`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((lesson) => {
          const record = progressById.get(lesson.id)
          return <LessonCard key={lesson.id} lesson={lesson} complete={Boolean(record?.complete)} progress={record} />
        })}
      </div>
      {!filtered.length && (
        <div className="mt-12 rounded-[2rem] border border-dashed border-black/15 p-12 text-center text-sm text-[var(--muted)]">
          No lessons match that search. Try another keyword or level.
        </div>
      )}
      <p className="mt-10 rounded-2xl bg-[var(--blue)]/45 p-4 text-xs leading-5 text-[var(--ink)]/65">
        Content note: this MVP organises vocabulary and links to official ISLRTC resources. Sign demonstrations and descriptions should be
        validated by qualified ISL educators before a public launch.
      </p>
    </div>
  )
}
