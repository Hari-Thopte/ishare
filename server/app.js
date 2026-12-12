import cors from 'cors'
import { randomBytes } from 'node:crypto'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import jwt from 'jsonwebtoken'
import { z } from 'zod'

import { hashToken, normalizeOrigin, readCookies } from './helpers.js'
import { createAuthRouter } from './routes/auth.js'
import { createLessonsRouter } from './routes/lessons.js'
import { createProgressRouter } from './routes/progress.js'
import { createContributionsRouter } from './routes/contributions.js'
import { createClassroomsRouter } from './routes/classrooms.js'
import { createAccountRouter, createEventsRouter } from './routes/account.js'
import { createAdminRouter } from './routes/admin.js'

const accessCookie = 'ishare_access'
const refreshCookie = 'ishare_refresh'
const refreshDurationMs = 30 * 24 * 60 * 60 * 1000

/**
 * @param {{
 *   store: import('./store.js').DataStore,
 *   jwtSecret: string,
 *   clientOrigin?: string,
 *   appOrigin?: string,
 *   secureCookies?: boolean,
 *   rateLimitStore?: import('express-rate-limit').Store | null,
 *   authLimit?: number,
 *   captureException?: (error?: unknown) => void,
 *   mailer?: import('./types.js').MailerService,
 *   bootstrapExpiresAt?: Date | string | number
 * }} options
 */
export function createApp({
  store,
  jwtSecret,
  clientOrigin = 'http://localhost:5173',
  appOrigin = clientOrigin,
  secureCookies = false,
  rateLimitStore,
  authLimit = 15,
  captureException = (_error) => {},
  mailer = { configured: false, send: async () => ({ delivered: false }) },
  bootstrapExpiresAt,
}) {
  const app = express()
  app.disable('x-powered-by')
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
          connectSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://storage.googleapis.com'],
          workerSrc: ["'self'", 'blob:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://i.ytimg.com'],
          frameSrc: ["'self'", 'https://www.youtube-nocookie.com'],
          styleSrc: ["'self'", "'unsafe-inline'"],
        },
      },
    }),
  )
  app.use(cors({ origin: clientOrigin, credentials: true }))
  app.use(express.json({ limit: '64kb' }))
  app.use((req, res, next) => {
    const origin = req.get('origin')
    const fetchSite = req.get('sec-fetch-site')
    const servingOrigin = normalizeOrigin(`${req.protocol}://${req.get('host')}`)
    const configuredOrigin = normalizeOrigin(clientOrigin)
    const browserConfirmedSameOrigin = fetchSite === 'same-origin'
    const trustedOrigin = browserConfirmedSameOrigin || !origin || [servingOrigin, configuredOrigin].includes(normalizeOrigin(origin))
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !trustedOrigin) {
      res.status(403).json({ message: 'This request came from an untrusted origin.' })
      return
    }
    next()
  })

  // Rate limiters
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authLimit,
    standardHeaders: true,
    legacyHeaders: false,
    ...(rateLimitStore ? { store: rateLimitStore } : {}),
  })

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    ...(rateLimitStore ? { store: rateLimitStore } : {}),
  })

  const joinLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    ...(rateLimitStore ? { store: rateLimitStore } : {}),
  })

  // Session & Cookie Helpers
  const cookieBase = { httpOnly: true, secure: secureCookies, sameSite: /** @type {const} */ ('lax'), path: '/' }
  /** @param {import('./types.js').UserRecord} user */
  const issueAccessToken = (user) => jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: '15m' })
  /** @param {import('./types.js').UserRecord} user @param {import('express').Response} res */
  const issueSession = async (user, res) => {
    const accessToken = issueAccessToken(user)
    const refreshToken = randomBytes(48).toString('base64url')
    const expiresAt = new Date(Date.now() + refreshDurationMs)
    await store.createSession(user.id, hashToken(refreshToken), expiresAt)
    res.cookie(accessCookie, accessToken, { ...cookieBase, maxAge: 15 * 60 * 1000 })
    res.cookie(refreshCookie, refreshToken, { ...cookieBase, maxAge: refreshDurationMs })
  }
  /** @param {import('express').Response} res */
  const clearSessionCookies = (res) => {
    res.clearCookie(accessCookie, cookieBase)
    res.clearCookie(refreshCookie, cookieBase)
  }
  /** @param {import('./types.js').UserRecord} user @param {string} purpose @param {string} field @param {import('jsonwebtoken').SignOptions['expiresIn']} expiresIn */
  const createAccountToken = async (user, purpose, field, expiresIn) => {
    const nonce = randomBytes(24).toString('base64url')
    await store.setUserNonce(user.id, field, nonce)
    return jwt.sign({ sub: user.id, purpose, nonce }, jwtSecret, { expiresIn })
  }
  /** @param {import('./types.js').UserRecord} user */
  const sendVerification = async (user) => {
    const token = await createAccountToken(user, 'verify-email', 'verificationNonce', '24h')
    const url = `${appOrigin}/verify-email?token=${encodeURIComponent(token)}`
    try {
      const delivery = await mailer.send({
        to: user.email,
        subject: 'Verify your Ishare email',
        html: `<p>Verify your Ishare email address:</p><p><a href="${url}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
      })
      return { token, delivered: delivery.delivered }
    } catch (error) {
      captureException(error)
      return { token, delivered: false }
    }
  }

  // Authentication Middleware
  /** @type {import('express').RequestHandler} */
  const requireAuth = async (req, res, next) => {
    const token = readCookies(req)[accessCookie] || req.headers.authorization?.replace(/^Bearer\s+/i, '')
    if (!token) {
      res.status(401).json({ message: 'Please sign in to continue.' })
      return
    }
    try {
      const payload = /** @type {import('jsonwebtoken').JwtPayload} */ (jwt.verify(token, jwtSecret))
      const user = await store.findUserById(String(payload.sub || ''))
      if (!user) {
        res.status(401).json({ message: 'Your session is no longer valid.' })
        return
      }
      req.user = user
      next()
    } catch {
      res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
    }
  }

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: store.mode, service: 'ishare-api' })
  })

  // Mount Modular Routes
  app.use(
    '/api/auth',
    createAuthRouter({
      store,
      jwtSecret,
      authLimiter,
      requireAuth,
      issueSession,
      clearSessionCookies,
      createAccountToken,
      sendVerification,
      refreshCookie,
      secureCookies,
      mailer,
      appOrigin,
      captureException,
      bootstrapExpiresAt,
    }),
  )

  app.use('/api/lessons', createLessonsRouter())

  app.use('/api', createProgressRouter({ store, requireAuth, mailer, appOrigin }))

  app.use('/api/contributions', createContributionsRouter({ store, requireAuth, generalLimiter }))

  app.use('/api/classrooms', createClassroomsRouter({ store, requireAuth, joinLimiter, generalLimiter }))

  app.use('/api/account', createAccountRouter({ store, requireAuth, clearSessionCookies }))
  app.use('/api/events', createEventsRouter({ store, requireAuth, generalLimiter }))
  app.use('/api/admin', createAdminRouter({ store, requireAuth, authLimiter }))

  // Global Error Handler
  app.use(
    /** @type {import('express').ErrorRequestHandler} */
    (
      (error, _req, res, _next) => {
        if (error instanceof z.ZodError || error?.name === 'ZodError') {
          res.status(400).json({ message: error.issues?.[0]?.message || 'Invalid request payload.', errors: error.issues })
          return
        }
        if (error?.name === 'CastError') {
          res.status(404).json({ message: 'Resource not found.' })
          return
        }
        captureException(error)
        console.error(error)
        res.status(500).json({ message: 'Something went wrong. Please try again.' })
      }
    ),
  )

  return app
}
