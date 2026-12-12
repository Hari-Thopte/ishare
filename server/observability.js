import * as Sentry from '@sentry/node'

/**
 * @param {{ dsn?: string, environment?: string }} [options]
 */
export function initServerMonitoring({ dsn = '', environment = 'development' } = {}) {
  if (!dsn) return { captureException: () => {}, flush: async () => true }
  Sentry.init({ dsn, environment, sendDefaultPii: false, tracesSampleRate: environment === 'production' ? 0.1 : 0 })
  return {
    captureException: (/** @type {unknown} */ error) => Sentry.captureException(error),
    flush: (timeout = 2000) => Sentry.flush(timeout),
  }
}
