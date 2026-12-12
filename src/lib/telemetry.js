let preferences = { analytics: false, errorReporting: false }
let sentry = /** @type {typeof import('@sentry/react') | null} */ (null)

export async function configureTelemetry(nextPreferences) {
  preferences = nextPreferences
  if (preferences.errorReporting && import.meta.env.VITE_SENTRY_DSN && !sentry) {
    sentry = await import('@sentry/react')
    sentry.init({
      dsn: import.meta.env.VITE_SENTRY_DSN,
      environment: import.meta.env.MODE,
      sendDefaultPii: false,
      tracesSampleRate: import.meta.env.PROD ? 0.05 : 0,
    })
  } else if (!preferences.errorReporting && sentry) {
    await sentry.close(1000)
    sentry = null
  }
}

export function trackEvent(name, properties = {}) {
  if (!preferences.analytics) return
  fetch('/api/events', {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, path: window.location.pathname, properties, consent: true }),
  }).catch(() => {})
}

export function reportError(error, context = {}) {
  if (!preferences.errorReporting || !sentry) return
  sentry.captureException(error, { extra: context })
}
