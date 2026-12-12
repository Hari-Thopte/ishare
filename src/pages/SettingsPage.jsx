import { Bell, Download, HardDrive, Keyboard, Languages, LockKeyhole, MoonStar, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.jsx'
import { LanguageSelector } from '../components/LanguageSelector.jsx'
import { OfflinePackManager } from '../components/OfflinePackManager.jsx'
import { PrivacyPreferences } from '../components/PrivacyControls.jsx'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { api } from '../lib/api.js'
import { useShortcutsEnabled } from '../lib/shortcuts.js'
import { trackEvent } from '../lib/telemetry.js'

export function SettingsPage() {
  const { user, clearUser } = useAuth()
  const { t } = useLanguage()
  const [shortcutsEnabled, setShortcutsEnabled] = useShortcutsEnabled()
  const navigate = useNavigate()
  const [exporting, setExporting] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [verificationToken, setVerificationToken] = useState('')
  const [streakReminders, setStreakReminders] = useState(() => {
    return localStorage.getItem('ishare_streak_reminders') === 'true'
  })
  const [reminderHour, setReminderHour] = useState(() => {
    return Number(localStorage.getItem('ishare_reminder_hour')) || 19
  })
  const [reviewReminders, setReviewReminders] = useState({
    enabled: false,
    channel: 'email',
    reminderHour: 19,
    dueCount: 0,
  })
  const [sendingReviewReminder, setSendingReviewReminder] = useState(false)

  useEffect(() => {
    let active = true
    api('/practice/review-reminders')
      .then((res) => {
        if (!active || !res) return
        setReviewReminders({
          enabled: Boolean(res.enabled),
          channel: res.channel || 'email',
          reminderHour: typeof res.reminderHour === 'number' ? res.reminderHour : 19,
          dueCount: res.dueCount || 0,
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const updateReviewReminders = async (patch) => {
    const optimistic = { ...reviewReminders, ...patch }
    setReviewReminders(optimistic)
    if (
      optimistic.enabled &&
      (optimistic.channel === 'push' || optimistic.channel === 'both') &&
      'Notification' in window &&
      Notification.permission !== 'granted'
    ) {
      try {
        await Notification.requestPermission()
      } catch {
        // Notification permission declined
      }
    }
    try {
      const res = await api('/practice/review-reminders', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: optimistic.enabled,
          channel: optimistic.channel,
          reminderHour: optimistic.reminderHour,
        }),
      })
      setNotice(res?.message || 'Spaced-repetition reminder settings saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update spaced-repetition reminder settings.')
    }
  }

  const sendReviewReminderNow = async () => {
    setSendingReviewReminder(true)
    setError('')
    try {
      const res = await api('/practice/review-reminders/send', {
        method: 'POST',
        body: JSON.stringify({ channel: reviewReminders.channel }),
      })
      if (res?.notification && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(res.notification.title, { body: res.notification.body })
      }
      setNotice(res?.message || 'Review reminder processed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send spaced-repetition reminder.')
    } finally {
      setSendingReviewReminder(false)
    }
  }

  const toggleStreakReminders = async (enabled) => {
    setStreakReminders(enabled)
    localStorage.setItem('ishare_streak_reminders', String(enabled))
    if (enabled && 'Notification' in window && Notification.permission !== 'granted') {
      try {
        await Notification.requestPermission()
      } catch {
        // Notification permission declined
      }
    }
    try {
      await api('/auth/push-subscription', {
        method: 'POST',
        body: JSON.stringify({
          endpoint: 'https://push.ishare.app/client/' + (user?.id || 'guest'),
          reminderHour,
        }),
      })
      setNotice(enabled ? `Streak reminder active for ${reminderHour}:00 daily.` : 'Streak reminders turned off.')
    } catch {
      setNotice(enabled ? 'Streak reminder enabled on this device.' : 'Streak reminders turned off.')
    }
  }

  const exportData = async () => {
    setExporting(true)
    setError('')
    try {
      const data = await api('/account/export')
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `ishare-data-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      URL.revokeObjectURL(url)
      setNotice('Your account export is ready.')
      trackEvent('data_exported')
    } catch (exportError) {
      setError(exportError.message)
    } finally {
      setExporting(false)
    }
  }

  const clearReferences = () => {
    localStorage.removeItem('ishare_sign_templates_v1')
    localStorage.removeItem('ishare_sign_templates_v2')
    setNotice('Saved teacher references were removed from this device.')
  }

  const sendVerification = async () => {
    setError('')
    try {
      const result = await api('/auth/send-verification', { method: 'POST' })
      setNotice(result.message)
      setVerificationToken(result.developmentToken || '')
    } catch (verificationError) {
      setError(verificationError.message)
    }
  }

  const deleteAccount = async (event) => {
    event.preventDefault()
    setDeleting(true)
    setError('')
    try {
      await api('/account', { method: 'DELETE', body: JSON.stringify({ password }) })
      localStorage.removeItem('ishare_sign_templates_v1')
      localStorage.removeItem('ishare_sign_templates_v2')
      clearUser()
      navigate('/', { replace: true })
    } catch (deleteError) {
      setError(deleteError.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="ACCOUNT & PRIVACY"
        title="Your learning data, under your control."
        copy="Review what is stored, download a portable copy, clear local camera references, or permanently delete your account."
      />

      {(error || notice) && (
        <p
          className={`mt-7 rounded-2xl px-5 py-4 text-sm font-semibold ${error ? 'bg-red-50 text-red-700' : 'bg-[var(--lime)]/45 text-[var(--ink)]'}`}
          role={error ? 'alert' : 'status'}
        >
          {error || notice}
        </p>
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--yellow)]">
              <MoonStar size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">Ishare</p>
              <h2 className="font-display text-xl font-bold">{t('settings.themeTitle')}</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-[var(--muted)]">{t('settings.themeCopy')}</p>
          <ThemeToggle className="mt-5 w-full" />
        </section>
        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--purple)]">
              <Languages size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">Ishare</p>
              <h2 className="font-display text-xl font-bold">{t('settings.languageTitle')}</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-[var(--muted)]">{t('settings.languageCopy')}</p>
          <LanguageSelector className="mt-5 w-full" />
        </section>
        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--coral-soft)] text-[var(--coral)]">
              <Keyboard size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">{t('settings.shortcutsEyebrow')}</p>
              <h2 className="font-display text-xl font-bold">{t('settings.shortcutsTitle')}</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-[var(--muted)]">{t('settings.shortcutsCopy')}</p>
          <div className="mt-6 flex items-center justify-between rounded-2xl bg-black/[.025] p-4">
            <div>
              <strong className="block text-sm font-bold">{t('settings.shortcutsToggleLabel')}</strong>
              <small className="text-xs text-[var(--muted)]">{t('settings.shortcutsToggleDesc')}</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={shortcutsEnabled}
              onClick={() => setShortcutsEnabled(!shortcutsEnabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                shortcutsEnabled ? 'bg-[var(--green)]' : 'bg-black/20'
              }`}
            >
              <span className="sr-only">{t('settings.shortcutsToggleLabel')}</span>
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  shortcutsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>
        <PrivacyPreferences />
        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--lime)] text-[var(--ink)]">
              <Bell size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">Habit & Practice</p>
              <h2 className="font-display text-xl font-bold">Daily Streak Reminders</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-[var(--muted)]">
            Receive a gentle browser reminder to practice one ISL sign daily and protect your {user?.streak || 0}-day learning streak.
          </p>
          <div className="mt-6 flex items-center justify-between rounded-2xl bg-black/[.025] p-4">
            <div>
              <strong className="block text-sm font-bold">Daily notifications</strong>
              <small className="text-xs text-[var(--muted)]">Alerts you at {reminderHour}:00 PM</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={streakReminders}
              onClick={() => toggleStreakReminders(!streakReminders)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                streakReminders ? 'bg-[var(--green)]' : 'bg-black/20'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  streakReminders ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-black/[.025] p-4 text-xs">
            <span className="font-bold text-[var(--muted)]">Preferred reminder time</span>
            <select
              value={reminderHour}
              onChange={(e) => {
                const hour = Number(e.target.value)
                setReminderHour(hour)
                localStorage.setItem('ishare_reminder_hour', String(hour))
              }}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-semibold"
              aria-label="Select reminder time"
            >
              {[17, 18, 19, 20, 21].map((h) => (
                <option key={h} value={h}>
                  {h > 12 ? `${h - 12}:00 PM` : `${h}:00 AM`}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-4 rounded-2xl border border-black/8 bg-black/[.02] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <strong className="block text-sm font-bold">Spaced-repetition review reminders</strong>
                <small className="text-xs text-[var(--muted)]">
                  Get notified when Leitner signs are due ({reviewReminders.dueCount} due now)
                </small>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reviewReminders.enabled}
                onClick={() => updateReviewReminders({ enabled: !reviewReminders.enabled })}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  reviewReminders.enabled ? 'bg-[var(--green)]' : 'bg-black/20'
                }`}
              >
                <span className="sr-only">Toggle spaced-repetition review reminders</span>
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    reviewReminders.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="flex items-center gap-2 font-bold text-[var(--muted)]">
                Delivery channel
                <select
                  value={reviewReminders.channel}
                  onChange={(e) => updateReviewReminders({ channel: e.target.value })}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--ink)]"
                  aria-label="Spaced-repetition reminder channel"
                >
                  <option value="email">Email</option>
                  <option value="push">Browser Push</option>
                  <option value="both">Email & Browser Push</option>
                </select>
              </label>
              <button
                type="button"
                onClick={sendReviewReminderNow}
                disabled={sendingReviewReminder}
                className="button button-ghost !px-3 !py-1.5 text-xs disabled:opacity-50"
              >
                {sendingReviewReminder ? 'Sending…' : 'Send review reminder now'}
              </button>
            </div>
          </div>
        </section>
        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--blue)]">
              <UserRound size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">Signed in as</p>
              <h2 className="font-display text-xl font-bold">{user?.name}</h2>
            </div>
          </div>
          <p className="mt-5 rounded-2xl bg-black/[.025] px-4 py-3 text-sm text-[var(--muted)]">{user?.email}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${user?.emailVerified ? 'bg-[var(--lime)]' : 'bg-[var(--yellow)]'}`}
            >
              {user?.emailVerified ? 'EMAIL VERIFIED' : 'VERIFICATION PENDING'}
            </span>
            {!user?.emailVerified && (
              <button onClick={sendVerification} className="text-xs font-bold underline underline-offset-4">
                Send verification link
              </button>
            )}
            {verificationToken && (
              <Link
                className="text-xs font-bold text-[var(--green)] underline"
                to={`/verify-email?token=${encodeURIComponent(verificationToken)}`}
              >
                Use local link
              </Link>
            )}
          </div>
          <div className="mt-5 flex items-start gap-3 text-xs leading-5 text-[var(--muted)]">
            <LockKeyhole size={17} className="mt-0.5 shrink-0 text-[var(--green)]" />
            <span>
              Your browser uses a short-lived, HTTP-only access session. Refresh sessions rotate automatically and are not readable by page
              scripts.
            </span>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/6 pt-4">
            <span className="text-xs text-[var(--muted)]">Replay the 3D signer and camera coaching tips.</span>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('ishare_onboarding_3d_v1')
                localStorage.removeItem('ishare_onboarding_camera_v1')
                setNotice('Onboarding guides reset. They will appear on your next lesson and practice session.')
              }}
              className="button button-ghost !px-3.5 !py-1.5 text-xs"
            >
              Reset onboarding guides
            </button>
          </div>
        </section>

        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--lime)]">
              <Download size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">Portability</p>
              <h2 className="font-display text-xl font-bold">Export account data</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-[var(--muted)]">
            Download your profile, activity dates, mastery records, weak terms, review schedule, and attempt history as JSON.
          </p>
          <button disabled={exporting} onClick={exportData} className="button button-dark mt-6 disabled:opacity-50">
            <Download size={17} /> {exporting ? 'Preparing…' : 'Download my data'}
          </button>
        </section>

        <section className="rounded-[2rem] border border-black/7 bg-white p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--yellow)]">
              <HardDrive size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--muted)]">On this device only</p>
              <h2 className="font-display text-xl font-bold">Camera references</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-[var(--muted)]">
            Teacher landmark sequences never leave this browser. Clearing them does not affect lessons or quiz progress.
          </p>
          <button onClick={clearReferences} className="button button-ghost mt-6">
            <Trash2 size={17} /> Clear local references
          </button>
        </section>

        <section className="rounded-[2rem] border border-red-200 bg-red-50/55 p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-red-100 text-red-700">
              <Trash2 size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold text-red-700/65">Permanent action</p>
              <h2 className="font-display text-xl font-bold text-red-900">Delete account</h2>
            </div>
          </div>
          <form className="mt-5" onSubmit={deleteAccount}>
            <label className="field-label">
              Confirm your password
              <input
                required
                minLength={6}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field !bg-white"
              />
            </label>
            <label className="mt-4 flex items-start gap-3 text-xs leading-5 text-red-900/70">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 h-5 w-5 accent-red-700"
              />
              <span>I understand that my profile, sessions, progress, and attempt history will be permanently deleted.</span>
            </label>
            <button disabled={deleting || !confirmed} className="button mt-6 !bg-red-700 !text-white disabled:opacity-50">
              <Trash2 size={17} /> {deleting ? 'Deleting…' : 'Delete my account'}
            </button>
          </form>
        </section>
      </div>

      <div className="mt-6">
        <OfflinePackManager />
      </div>

      <section className="mt-6 flex items-start gap-4 rounded-[2rem] bg-[var(--dark-panel)] p-7 text-white">
        <ShieldCheck size={24} className="shrink-0 text-[var(--lime-bright)]" />
        <div>
          <h2 className="font-display text-xl font-bold">Privacy boundary</h2>
          <p className="mt-2 text-sm leading-6 text-white/55">
            Quiz progress is stored with your account. Camera frames and teacher references are processed locally and are never uploaded by
            Ishare.
          </p>
        </div>
      </section>
    </div>
  )
}
