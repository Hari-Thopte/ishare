import { ArrowRight, Bell, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'

export function AdaptiveReviewCard({ onSelectTerms = (_terms) => {} }) {
  const [data, setData] = useState(/** @type {import('../types.d.ts').AdaptiveReviewResponse | null} */ (null))
  const [loading, setLoading] = useState(true)
  const [reminderStatus, setReminderStatus] = useState('')
  const [sendingReminder, setSendingReminder] = useState(false)

  useEffect(() => {
    let active = true
    api('/practice/adaptive-review')
      .then((res) => {
        if (active) setData(res)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (loading || !data || !data.terms?.length) return null

  const sendReviewReminder = async () => {
    setSendingReminder(true)
    setReminderStatus('')
    try {
      const canNotify = typeof window !== 'undefined' && 'Notification' in window
      if (canNotify && Notification.permission === 'default') {
        try {
          await Notification.requestPermission()
        } catch {
          // ignore declined permission
        }
      }
      const res = await api('/practice/review-reminders/send', {
        method: 'POST',
        body: JSON.stringify({ channel: canNotify && Notification.permission === 'granted' ? 'both' : 'email' }),
      })
      if (res?.notification && canNotify && Notification.permission === 'granted') {
        new Notification(res.notification.title, { body: res.notification.body })
      }
      setReminderStatus(res?.message || 'Review reminder triggered.')
    } catch (err) {
      setReminderStatus(err instanceof Error ? err.message : 'Could not send reminder.')
    } finally {
      setSendingReminder(false)
    }
  }

  return (
    <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[var(--purple)]/15 via-[var(--yellow)]/20 to-[var(--lime)]/20 p-7 shadow-lg">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-[var(--coral)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
              <Sparkles size={12} /> Adaptive Review
            </span>
            <span className="text-xs font-bold text-[var(--muted)]">
              {data.totalMistakes} mistake{data.totalMistakes === 1 ? '' : 's'} tracked
            </span>
            {data.spacedSchedule?.dueToday !== undefined && (
              <span className="rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                {data.spacedSchedule.dueToday} due today
              </span>
            )}
          </div>
          <h3 className="mt-3 font-display text-2xl font-bold tracking-tight">Daily Mistake Buster</h3>
          <p className="mt-1 text-xs text-[var(--muted)]">Focus on the signs you previously struggled with during quizzes and practice:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.terms.map((item) => (
              <span
                key={item.term}
                className="flex items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3 py-1 text-xs font-bold text-[var(--ink)] shadow-xs"
              >
                {item.term}
                <span className="rounded-full bg-black/5 px-1.5 py-0.2 text-[10px] text-[var(--muted)]">{item.count}×</span>
                {item.repetitionStage && (
                  <span className="rounded-full bg-black/5 px-1.5 py-0.2 text-[9px] font-normal text-[var(--muted)]">
                    {item.repetitionStage}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {Boolean(data.spacedSchedule?.dueToday) && (
            <button
              type="button"
              onClick={sendReviewReminder}
              disabled={sendingReminder}
              className="button button-ghost justify-center !px-3.5 !py-2.5 text-xs disabled:opacity-50"
            >
              <Bell size={15} /> {sendingReminder ? 'Sending…' : 'Remind me'}
            </button>
          )}
          <Link
            to="/app/practice"
            className="button button-dark justify-center shadow-md"
            onClick={() => onSelectTerms?.(data.recommendedDrill)}
          >
            <RotateCcw size={16} /> Drill these signs <ArrowRight size={16} />
          </Link>
        </div>
      </div>
      {reminderStatus && (
        <p className="mt-4 rounded-xl bg-white/75 px-3.5 py-2 text-xs font-semibold text-[var(--ink)]" role="status">
          {reminderStatus}
        </p>
      )}
    </div>
  )
}
