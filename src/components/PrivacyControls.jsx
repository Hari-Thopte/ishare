import { BarChart3, Bug, ShieldCheck } from 'lucide-react'
import { usePrivacy } from '../context/PrivacyContext.jsx'

export function PrivacyBanner() {
  const { preferences, updatePreferences } = usePrivacy()
  if (preferences.decided) return null
  return (
    <section
      className="fixed inset-x-4 bottom-4 z-[90] mx-auto max-w-3xl rounded-[1.7rem] border border-white/10 bg-[var(--dark-panel)] p-5 text-white shadow-2xl md:flex md:items-center md:gap-6"
      aria-label="Privacy choices"
    >
      <ShieldCheck className="shrink-0 text-[var(--lime-bright)]" />
      <div className="mt-3 flex-1 md:mt-0">
        <h2 className="font-display text-lg font-bold">Choose optional diagnostics</h2>
        <p className="mt-1 text-xs leading-5 text-white/55">
          Essential sessions and progress always work. Anonymous product events and client error reports stay off unless you allow them.
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 md:mt-0">
        <button
          onClick={() => updatePreferences({ analytics: false, errorReporting: false })}
          className="rounded-full border border-white/20 px-4 py-2 text-xs font-bold"
        >
          Essential only
        </button>
        <button
          onClick={() => updatePreferences({ analytics: true, errorReporting: true })}
          className="rounded-full bg-[var(--lime)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
        >
          Allow diagnostics
        </button>
      </div>
    </section>
  )
}

export function PrivacyPreferences() {
  const { preferences, updatePreferences } = usePrivacy()
  return (
    <section className="rounded-[2rem] border border-black/7 bg-white p-7">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--purple)]">
          <ShieldCheck size={21} />
        </span>
        <div>
          <p className="text-xs font-semibold text-[var(--muted)]">Consent controls</p>
          <h2 className="font-display text-xl font-bold">Optional diagnostics</h2>
        </div>
      </div>
      <div className="mt-5 space-y-4">
        <Preference
          icon={BarChart3}
          title="Product analytics"
          copy="Stores page and learning-flow events for 90 days with your account. No camera frames or sign references."
          checked={preferences.analytics}
          onChange={(analytics) => updatePreferences({ analytics })}
        />
        <Preference
          icon={Bug}
          title="Client error reports"
          copy="Sends technical errors without default personal information when a monitoring DSN is configured."
          checked={preferences.errorReporting}
          onChange={(errorReporting) => updatePreferences({ errorReporting })}
        />
      </div>
    </section>
  )
}

function Preference({ icon: Icon, title, copy, checked, onChange }) {
  return (
    <label className="flex items-start gap-4 rounded-2xl bg-black/[.025] p-4">
      <Icon size={19} className="mt-0.5 shrink-0 text-[var(--green)]" />
      <span className="flex-1">
        <strong className="block text-sm">{title}</strong>
        <span className="mt-1 block text-xs leading-5 text-[var(--muted)]">{copy}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 accent-[var(--coral)]"
      />
    </label>
  )
}
