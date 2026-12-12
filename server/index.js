import 'dotenv/config'
import { existsSync } from 'node:fs'
import path from 'node:path'
import express from 'express'
import { createApp } from './app.js'
import { initServerMonitoring } from './observability.js'
import { createMailer } from './mailer.js'
import { createRateLimitBackend } from './rateLimitStore.js'
import { DataStore } from './store.js'

if (!process.env.NODE_ENV) {
  throw new Error('NODE_ENV must be explicitly set (development, test, or production). Refusing to start with unset NODE_ENV.')
}
const production = process.env.NODE_ENV === 'production'
const devOrTest = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'
const port = Number(process.env.PORT) || 5050
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173'
const jwtSecret = process.env.JWT_SECRET || (devOrTest ? 'ishare-local-development-secret-change-me' : '')

if (
  !devOrTest &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET === 'ishare-local-development-secret-change-me')
) {
  throw new Error('Production/non-dev environments require JWT_SECRET with at least 32 characters and cannot use the development secret.')
}
if (production && !process.env.MONGODB_URI) {
  throw new Error('Production requires MONGODB_URI; the in-memory demo store is development-only.')
}
if (production && !process.env.RESEND_API_KEY) {
  throw new Error('Production requires RESEND_API_KEY for verification and password reset delivery.')
}

const monitoring = initServerMonitoring({ dsn: process.env.SENTRY_DSN, environment: process.env.NODE_ENV })
const mailer = createMailer({ apiKey: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM })
const rateLimitBackend = await createRateLimitBackend(process.env.REDIS_URL)
const store = new DataStore()

try {
  await store.connect(process.env.MONGODB_URI)
} catch (error) {
  monitoring.captureException(error)
  console.error('Could not connect to MongoDB:', error instanceof Error ? error.message : String(error))
  process.exit(1)
}

const app = createApp({
  store,
  jwtSecret,
  clientOrigin,
  appOrigin: process.env.APP_ORIGIN || clientOrigin,
  secureCookies: production,
  rateLimitStore: rateLimitBackend.store,
  captureException: monitoring.captureException,
  mailer,
})
if (production) app.set('trust proxy', 1)

const distPath = path.resolve('dist')
if (existsSync(distPath)) {
  app.use(express.static(distPath, { maxAge: production ? '1h' : 0 }))
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next()
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

const server = app.listen(port, () => {
  console.log(`Ishare API ready at http://localhost:${port} (${store.mode} database)`)
})

const shutdown = async (/** @type {NodeJS.Signals} */ signal) => {
  console.log(`${signal} received; shutting down Ishare.`)
  server.close(async () => {
    await Promise.allSettled([store.disconnect(), rateLimitBackend.close(), monitoring.flush()])
    process.exit(0)
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
