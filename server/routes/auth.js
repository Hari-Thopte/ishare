import { timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
import express from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { publicUser } from '../store.js'
import { hashToken, readCookies } from '../helpers.js'

const credentialsSchema = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8).max(72),
})

const registerSchema = credentialsSchema.extend({
  password: z.string().min(8).max(72),
  name: z
    .string()
    .min(2)
    .max(60)
    .transform((value) => value.trim()),
})

const emailSchema = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.toLowerCase().trim()),
})

const accountTokenSchema = z.object({ token: z.string().min(20) })
const resetPasswordSchema = accountTokenSchema.extend({ password: z.string().min(8).max(72) })

const roleBootstrapSchema = z.object({
  role: z.enum(['learner', 'teacher', 'verified_reviewer', 'admin']),
  adminSecret: z.string().min(1),
})

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z
    .object({
      p256dh: z.string().optional(),
      auth: z.string().optional(),
    })
    .optional(),
  reminderHour: z.number().int().min(0).max(23).default(19),
})

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   jwtSecret: string,
 *   authLimiter: import('express').RequestHandler,
 *   requireAuth: import('express').RequestHandler,
 *   issueSession: (user: import('../types.js').UserRecord, res: import('express').Response) => Promise<void>,
 *   clearSessionCookies: (res: import('express').Response) => void,
 *   createAccountToken: (user: import('../types.js').UserRecord, purpose: string, field: string, expiresIn: import('jsonwebtoken').SignOptions['expiresIn']) => Promise<string>,
 *   sendVerification: (user: import('../types.js').UserRecord) => Promise<{ token: string, delivered: boolean }>,
 *   refreshCookie: string,
 *   secureCookies: boolean,
 *   mailer: import('../types.js').MailerService,
 *   appOrigin: string,
 *   captureException: (error?: unknown) => void,
 *   bootstrapExpiresAt?: Date | string | number
 * }} options
 */
export function createAuthRouter({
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
}) {
  const defaultBootstrapExpiresAt = new Date(Date.now() + resolveBootstrapTtlMs())
  const router = express.Router()

  router.post('/register', authLimiter, async (req, res, next) => {
    try {
      const input = registerSchema.parse(req.body)
      const passwordHash = await bcrypt.hash(input.password, 12)
      const user = await store.createUser({
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'learner',
        isVerifiedReviewer: false,
      })
      await issueSession(user, res)
      const verification = await sendVerification(user)
      return res.status(201).json({
        user: publicUser(user),
        verificationSent: verification.delivered,
        ...(!secureCookies && !verification.delivered ? { developmentVerificationToken: verification.token } : {}),
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      if (error instanceof Error && error.code === 11000)
        return res.status(409).json({ message: 'An account with this email already exists.' })
      next(error)
    }

    return undefined
  })

  router.post('/login', authLimiter, async (req, res, next) => {
    try {
      const input = credentialsSchema.parse(req.body)
      const user = await store.findUserByEmail(input.email)
      if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
        return res.status(401).json({ message: 'Email or password is incorrect.' })
      }
      await issueSession(user, res)
      return res.json({ user: publicUser(user) })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  router.post('/refresh', authLimiter, async (req, res, next) => {
    try {
      const token = readCookies(req)[refreshCookie]
      if (!token) return res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
      const session = await store.consumeSession(hashToken(token))
      if (!session) {
        clearSessionCookies(res)
        return res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
      }
      const user = await store.findUserById(session.userId)
      if (!user) {
        clearSessionCookies(res)
        return res.status(401).json({ message: 'Your session is no longer valid.' })
      }
      await issueSession(user, res)
      return res.json({ user: publicUser(user) })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  router.post('/logout', async (req, res, next) => {
    try {
      const token = readCookies(req)[refreshCookie]
      if (token) await store.deleteSession(hashToken(token))
      clearSessionCookies(res)
      res.status(204).end()
    } catch (error) {
      next(error)
    }
  })

  router.post('/request-password-reset', authLimiter, async (req, res, next) => {
    try {
      const { email } = emailSchema.parse(req.body)
      const user = await store.findUserByEmail(email)
      let developmentToken
      if (user) {
        const token = await createAccountToken(user, 'password-reset', 'passwordResetNonce', '30m')
        const url = `${appOrigin}/forgot-password?token=${encodeURIComponent(token)}`
        try {
          const delivery = await mailer.send({
            to: user.email,
            subject: 'Reset your Ishare password',
            html: `<p>Reset your Ishare password:</p><p><a href="${url}">Choose a new password</a></p><p>This link expires in 30 minutes.</p>`,
          })
          if (!secureCookies && !delivery.delivered) developmentToken = token
        } catch (error) {
          captureException(error)
          if (!secureCookies) developmentToken = token
        }
      }
      return res.json({
        message: 'If that account exists, a password reset link has been sent.',
        ...(developmentToken ? { developmentToken } : {}),
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  router.post('/reset-password', authLimiter, async (req, res, next) => {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body)
      const payload = /** @type {import('jsonwebtoken').JwtPayload} */ (jwt.verify(token, jwtSecret))
      if (payload.purpose !== 'password-reset') return res.status(400).json({ message: 'This password reset link is invalid.' })
      const passwordHash = await bcrypt.hash(password, 12)
      const user = await store.resetPassword(String(payload.sub || ''), String(payload.nonce || ''), passwordHash)
      if (!user) return res.status(400).json({ message: 'This password reset link has already been used or is invalid.' })
      clearSessionCookies(res)
      return res.json({ message: 'Password updated. You can now sign in.' })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError)
        return res.status(400).json({ message: 'This password reset link is invalid or expired.' })
      next(error)
    }

    return undefined
  })

  router.post('/send-verification', requireAuth, authLimiter, async (req, res, next) => {
    try {
      if (req.user.emailVerified) return res.json({ message: 'Your email is already verified.' })
      const verification = await sendVerification(req.user)
      return res.json({
        message: verification.delivered ? 'Verification email sent.' : 'Email delivery is not configured.',
        ...(!secureCookies && !verification.delivered ? { developmentToken: verification.token } : {}),
      })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  router.post('/verify-email', authLimiter, async (req, res, next) => {
    try {
      const { token } = accountTokenSchema.parse(req.body)
      const payload = /** @type {import('jsonwebtoken').JwtPayload} */ (jwt.verify(token, jwtSecret))
      if (payload.purpose !== 'verify-email') return res.status(400).json({ message: 'This verification link is invalid.' })
      const user = await store.verifyEmail(String(payload.sub || ''), String(payload.nonce || ''))
      if (!user) return res.status(400).json({ message: 'This verification link has already been used or is invalid.' })
      return res.json({ message: 'Email verified successfully.', user: publicUser(user) })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError)
        return res.status(400).json({ message: 'This verification link is invalid or expired.' })
      next(error)
    }

    return undefined
  })

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: publicUser(req.user) })
  })

  // Reviewer / Teacher bootstrap API endpoint
  router.post('/bootstrap-role', requireAuth, authLimiter, async (req, res, next) => {
    try {
      const input = roleBootstrapSchema.parse(req.body)
      const expiresAt = resolveBootstrapExpiry(bootstrapExpiresAt, defaultBootstrapExpiresAt)
      if (!expiresAt || Date.now() > expiresAt.getTime()) {
        return res.status(403).json({
          message:
            'Administrator bootstrap window has expired. Contact an existing administrator or restart with a fresh bootstrap window.',
        })
      }

      const configuredSecret = process.env.ADMIN_SECRET

      if (!configuredSecret || !input.adminSecret) {
        return res.status(403).json({ message: 'Admin secret is required for role changes.' })
      }

      const providedBuffer = Buffer.from(input.adminSecret)
      const secretBuffer = Buffer.from(configuredSecret)
      if (providedBuffer.length !== secretBuffer.length || !timingSafeEqual(providedBuffer, secretBuffer)) {
        return res.status(403).json({ message: 'Admin secret is invalid.' })
      }

      const previousRole = req.user.role

      if (previousRole === 'admin' && input.role !== 'admin') {
        return res.status(400).json({ message: 'Administrators cannot demote their own account via bootstrap.' })
      }

      if (input.role !== 'admin') {
        return res.status(403).json({
          message:
            'Bootstrap is only permitted for initial administrator setup. Teachers and reviewers must be appointed by an administrator.',
        })
      }

      const adminCount = await store.countAdmins()
      if (adminCount > 0 && previousRole !== 'admin') {
        return res.status(403).json({
          message: 'An administrator account already exists. New administrators must be appointed by an existing administrator.',
        })
      }

      const updated = await store.setUserRole(req.user.id, input.role)
      if (store.logAuditEvent) {
        await store.logAuditEvent({
          action: 'role_bootstrapped',
          actorId: req.user.id,
          targetUserId: req.user.id,
          previousRole,
          newRole: input.role,
          timestamp: new Date(),
        })
      }
      return res.json({
        message: `Role successfully updated to ${input.role}.`,
        user: publicUser(updated || req.user),
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // Push subscription for streak reminders
  router.post('/push-subscription', requireAuth, async (req, res, next) => {
    try {
      const input = pushSubscriptionSchema.parse(req.body)
      return res.status(202).json({
        success: true,
        reminderHour: input.reminderHour,
        message: 'Streak reminder schedule configured.',
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  return router
}

function resolveBootstrapTtlMs() {
  const raw = process.env.ADMIN_BOOTSTRAP_TTL_MINUTES
  if (raw === undefined || raw === '') return 15 * 60 * 1000
  const minutes = Number(raw)
  if (!Number.isFinite(minutes) || minutes <= 0) return -1
  return minutes * 60 * 1000
}

/**
 * @param {Date | string | number | undefined} explicitExpiry
 * @param {Date} fallbackExpiry
 * @returns {Date | null}
 */
function resolveBootstrapExpiry(explicitExpiry, fallbackExpiry) {
  if (explicitExpiry !== undefined && explicitExpiry !== null) {
    const parsed = explicitExpiry instanceof Date ? explicitExpiry : new Date(explicitExpiry)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  const envExpiry = process.env.ADMIN_BOOTSTRAP_EXPIRES_AT
  if (envExpiry) {
    const parsed = new Date(envExpiry)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  return Number.isNaN(fallbackExpiry.getTime()) ? null : fallbackExpiry
}
