import { AlertCircle, RefreshCcw } from 'lucide-react'
import { AnimatedLogo } from './Logo.jsx'

export function PageLoader({ label = 'Loading your learning space…', fullScreen = false }) {
  return (
    <div
      className={`grid place-items-center px-6 text-center ${fullScreen ? 'min-h-screen bg-[var(--paper)]' : 'min-h-[55vh]'}`}
      role="status"
      aria-live="polite"
    >
      <div>
        <AnimatedLogo variant="loading" className="mx-auto" />
        <div className="loader mx-auto mt-5" aria-hidden="true" />
        <p className="mt-4 text-sm font-semibold text-[var(--muted)]">{label}</p>
      </div>
    </div>
  )
}

export function ErrorState({
  title = 'We could not load this page.',
  message = 'Check your connection and try again.',
  onRetry = /** @type {(() => void)|null} */ (null),
}) {
  return (
    <div className="grid min-h-[55vh] place-items-center px-6">
      <div className="w-full max-w-lg rounded-[2rem] border border-black/7 bg-white p-8 text-center shadow-sm" role="alert">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--coral-soft)]">
          <AlertCircle size={25} />
        </div>
        <h2 className="mt-5 font-display text-2xl font-bold tracking-[-.035em]">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{message}</p>
        {onRetry && (
          <button onClick={onRetry} className="button button-dark mt-6">
            <RefreshCcw size={16} /> Try again
          </button>
        )}
      </div>
    </div>
  )
}
