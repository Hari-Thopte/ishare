import bcrypt from 'bcryptjs'
import express from 'express'
import { z } from 'zod'
import { publicUser } from '../store.js'
import { lessons } from '../data/lessons.js'
import { buildPracticeAccess, buildSessionProgress, decorateProgressRecord, practiceUnlockCount } from '../helpers.js'

const passwordConfirmationSchema = z.object({ password: z.string().min(8).max(72) })

const eventSchema = z.object({
  name: z.enum(['page_view', 'lesson_started', 'quiz_completed', 'practice_started', 'sign_checked', 'data_exported']),
  path: z.string().max(200).default(''),
  properties: z.record(z.string(), z.union([z.string().max(100), z.number(), z.boolean()])).default({}),
  consent: z.literal(true),
})

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   requireAuth: import('express').RequestHandler,
 *   clearSessionCookies: (res: import('express').Response) => void
 * }} options
 */
export function createAccountRouter({ store, requireAuth, clearSessionCookies }) {
  const router = express.Router()

  // GET /api/account/export - comprehensive data export including contributions and classrooms
  router.get('/export', requireAuth, async (req, res, next) => {
    try {
      const [progress, analyticsEvents, contributions, classrooms, curricula, signReviews, reviewerEntries] = await Promise.all([
        store.getProgress(req.user.id),
        store.getEvents(req.user.id),
        store.getContributionsByUser(req.user.id),
        store.getClassroomsForUser(req.user.id),
        store.getCurriculaForTeacher(req.user.id),
        store.getSignReviews(req.user.id),
        store.getReviewsByReviewer(req.user.id),
      ])
      res.json({
        exportedAt: new Date().toISOString(),
        profile: publicUser(req.user),
        activityDates: req.user.activityDates || [],
        progress,
        analyticsEvents,
        contributions,
        classrooms,
        curricula,
        signReviews,
        reviewerEntries,
      })
    } catch (error) {
      next(error)
    }
  })

  // DELETE /api/account - completely purge user data including contributions and classrooms
  router.delete('/', requireAuth, async (req, res, next) => {
    try {
      const { password } = passwordConfirmationSchema.parse(req.body)
      if (!(await bcrypt.compare(password, req.user.passwordHash))) {
        return res.status(401).json({ message: 'Password is incorrect.' })
      }
      await store.deleteUser(req.user.id)
      clearSessionCookies(res)
      return res.status(204).end()
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  return router
}

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   requireAuth: import('express').RequestHandler,
 *   generalLimiter: import('express').RequestHandler
 * }} options
 */
export function createEventsRouter({ store, requireAuth, generalLimiter }) {
  const router = express.Router()

  // POST /api/events - save analytics event (rate limited)
  router.post('/', requireAuth, generalLimiter, async (req, res, next) => {
    try {
      const { name, path, properties } = eventSchema.parse(req.body)
      if (name === 'practice_started' || name === 'sign_checked') {
        const progress = (await store.getProgress(req.user.id)).map(decorateProgressRecord)
        const access = buildPracticeAccess(buildSessionProgress(progress, lessons), lessons)
        if (!access.unlocked) {
          return res
            .status(403)
            .json({ message: `Complete any ${practiceUnlockCount} level quizzes across Easy or Hard to unlock Practice.` })
        }
      }
      await store.saveEvent(req.user.id, { name, path, properties })
      return res.status(202).json({ accepted: true })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  return router
}
