import express from 'express'
import { z } from 'zod'
import { LEVELS_PER_SESSION, getLevelConfig, progressKey } from '../data/levels.js'
import { lessons } from '../data/lessons.js'
import { buildPracticeAccess, buildRecommendations, buildSessionProgress, decorateProgressRecord, startOfUtcWeek } from '../helpers.js'

const ALL_LESSON_TERMS = new Set(
  lessons.flatMap((lesson) => [...lesson.words.map((word) => word.term), ...(lesson.sentences || []).map((sentence) => sentence.term)]),
)

const progressSchema = z.object({
  score: z.number().min(0).max(100).default(0),
  incorrectTerms: z.array(z.string().min(1).max(80)).max(10).default([]),
  testedTerms: z.array(z.string().min(1).max(80)).max(50).optional(),
  correctTerms: z.array(z.string().min(1).max(80)).max(50).optional(),
  level: z.number().int().min(1).max(LEVELS_PER_SESSION).default(1),
})

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   requireAuth: import('express').RequestHandler,
 *   mailer?: import('../types.js').MailerService,
 *   appOrigin?: string
 * }} options
 */
export function createProgressRouter({
  store,
  requireAuth,
  mailer = { configured: false, send: async () => ({ delivered: false }) },
  appOrigin = 'http://localhost:5173',
}) {
  const router = express.Router()

  router.get('/progress', requireAuth, async (req, res, next) => {
    try {
      const progress = (await store.getProgress(req.user.id)).map(decorateProgressRecord)
      const completed = progress.filter((/** @type {import('../types.js').ProgressRecord} */ item) => item.completed).length
      const average = progress.length
        ? Math.round(
            progress.reduce((/** @type {number} */ sum, /** @type {import('../types.js').ProgressRecord} */ item) => sum + item.score, 0) /
              progress.length,
          )
        : 0
      const attempts = progress.reduce(
        (/** @type {number} */ sum, /** @type {import('../types.js').ProgressRecord} */ item) => sum + (item.attempts || 0),
        0,
      )
      const weekStart = startOfUtcWeek(new Date())
      const weeklyMastered = progress.filter(
        (/** @type {import('../types.js').ProgressRecord} */ item) => item.masteredAt && new Date(item.masteredAt) >= weekStart,
      ).length
      const sessionProgress = buildSessionProgress(progress, lessons)
      const recommendations = buildRecommendations(sessionProgress, lessons)
      const recommendedLevel = recommendations[0]?.level || 1
      const nextMasteryScore = getLevelConfig(recommendedLevel).masteryScore
      return res.json({
        progress,
        sessionProgress,
        summary: {
          completed,
          total: lessons.length * LEVELS_PER_SESSION,
          average,
          attempts,
          weeklyMastered,
          masteryScore: nextMasteryScore,
          nextMasteryScore,
          recommendations,
          recommendedLessonId: recommendations[0]?.lessonId || null,
          recommendedLevel,
          xp:
            req.user.xp ||
            progress.reduce(
              (/** @type {number} */ sum, /** @type {import('../types.js').ProgressRecord} */ item) => sum + (item.xp || 0),
              0,
            ),
          streak: req.user.streak || 0,
        },
      })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  router.get('/practice/access', requireAuth, async (req, res, next) => {
    try {
      const progress = (await store.getProgress(req.user.id)).map(decorateProgressRecord)
      const sessionProgress = buildSessionProgress(progress, lessons)
      return res.json(buildPracticeAccess(sessionProgress, lessons))
    } catch (error) {
      next(error)
    }

    return undefined
  })

  router.get('/practice/adaptive-review', requireAuth, async (req, res, next) => {
    try {
      const reviewTerms = await store.getAdaptiveReviewTerms(req.user.id)
      const topTerms = reviewTerms.slice(0, 8)
      const nowMs = Date.now()

      // Persisted Leitner spaced-repetition scheduling for missed signs
      const spacedTerms = topTerms.map((/** @type {import('../types.js').AdaptiveReviewTerm} */ item) => {
        const box = item.leitnerBox || 1
        const intervalDays = item.intervalDays || (box === 1 ? 1 : box === 2 ? 3 : 7)
        const nextReviewDate = item.nextReviewDate || new Date(nowMs + intervalDays * 86400000).toISOString()
        const dueForReview = new Date(nextReviewDate).getTime() <= nowMs
        return {
          ...item,
          leitnerBox: box,
          intervalDays,
          nextReviewDate,
          repetitionStage: box === 1 ? 'Daily Drill' : box === 2 ? '3-Day Interval' : 'Weekly Retention',
          dueForReview,
        }
      })

      return res.json({
        terms: spacedTerms,
        totalMistakes: reviewTerms.reduce(
          (/** @type {number} */ sum, /** @type {import('../types.js').AdaptiveReviewTerm} */ item) => sum + item.count,
          0,
        ),
        recommendedDrill: topTerms.slice(0, 4).map((/** @type {import('../types.js').AdaptiveReviewTerm} */ item) => item.term),
        spacedSchedule: {
          dueToday: spacedTerms.filter((t) => t.dueForReview).length,
          upcomingInterval: spacedTerms.filter((t) => !t.dueForReview).length,
        },
      })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // POST /api/practice/review-sign - promote/demote Leitner spaced-repetition stage for a sign
  router.post('/practice/review-sign', requireAuth, async (req, res, next) => {
    try {
      const reviewSchema = z.object({
        term: z.string().trim().min(1).max(80),
        correct: z.boolean(),
      })
      const { term, correct } = reviewSchema.parse(req.body)
      if (!ALL_LESSON_TERMS.has(term)) {
        return res.status(400).json({ message: 'Term must belong to an official lesson.' })
      }
      const review = await store.recordSignPractice(req.user.id, term, correct)
      return res.json({ message: 'Review recorded.', review })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  const reviewReminderSchema = z.object({
    enabled: z.boolean().optional(),
    channel: z.enum(['email', 'push', 'both']).optional(),
    reminderHour: z.number().int().min(0).max(23).optional(),
    pushEndpoint: z.string().url().nullable().optional(),
  })

  // GET /api/practice/review-reminders - read spaced-repetition reminder preferences & due count
  router.get('/practice/review-reminders', requireAuth, async (req, res, next) => {
    try {
      const [settings, reviewTerms] = await Promise.all([
        store.getReviewReminderSettings(req.user.id),
        store.getAdaptiveReviewTerms(req.user.id),
      ])
      const nowMs = Date.now()
      const dueTerms = reviewTerms
        .filter((/** @type {import('../types.js').AdaptiveReviewTerm} */ item) => new Date(item.nextReviewDate).getTime() <= nowMs)
        .map((/** @type {import('../types.js').AdaptiveReviewTerm} */ item) => item.term)
      return res.json({
        ...settings,
        dueCount: dueTerms.length,
        dueTerms: dueTerms.slice(0, 8),
        emailConfigured: Boolean(mailer.configured),
      })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // PUT /api/practice/review-reminders - update spaced-repetition reminder preferences
  router.put('/practice/review-reminders', requireAuth, async (req, res, next) => {
    try {
      const patch = reviewReminderSchema.parse(req.body)
      const settings = await store.updateReviewReminderSettings(req.user.id, patch)
      return res.json({
        ...settings,
        emailConfigured: Boolean(mailer.configured),
        message: settings.enabled ? 'Spaced-repetition review reminders enabled.' : 'Spaced-repetition review reminders paused.',
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // POST /api/practice/review-reminders/send - dispatch push/email reminder for due spaced-repetition signs
  router.post('/practice/review-reminders/send', requireAuth, async (req, res, next) => {
    try {
      const [settings, reviewTerms] = await Promise.all([
        store.getReviewReminderSettings(req.user.id),
        store.getAdaptiveReviewTerms(req.user.id),
      ])
      const nowMs = Date.now()
      const dueTerms = reviewTerms
        .filter((/** @type {import('../types.js').AdaptiveReviewTerm} */ item) => new Date(item.nextReviewDate).getTime() <= nowMs)
        .map((/** @type {import('../types.js').AdaptiveReviewTerm} */ item) => item.term)

      if (dueTerms.length === 0) {
        return res.json({
          sent: false,
          reason: 'no_due_reviews',
          dueCount: 0,
          dueTerms: [],
          message: 'All spaced-repetition signs are up to date — nothing due right now.',
        })
      }

      const channel = req.body?.channel && ['email', 'push', 'both'].includes(req.body.channel) ? req.body.channel : settings.channel
      const previewList = dueTerms.slice(0, 6).join(', ')
      const practiceUrl = `${appOrigin}/app/practice`
      let emailDelivered = false

      if (channel === 'email' || channel === 'both') {
        const result = await mailer.send({
          to: req.user.email,
          subject: `Ishare: ${dueTerms.length} ISL sign${dueTerms.length === 1 ? '' : 's'} due for spaced-repetition review`,
          html: `<p>Hi ${req.user.name},</p><p>You have <strong>${dueTerms.length}</strong> ISL sign${dueTerms.length === 1 ? '' : 's'} ready for spaced-repetition review: <strong>${previewList}</strong>.</p><p><a href="${practiceUrl}">Open Practice Studio</a> to strengthen your recall.</p>`,
        })
        emailDelivered = Boolean(result?.delivered)
      }

      const sentAt = new Date()
      await store.updateReviewReminderSettings(req.user.id, { lastSentAt: sentAt })

      const pushNotification =
        channel === 'push' || channel === 'both'
          ? {
              title: 'ISL Spaced-Repetition Review Due',
              body: `${dueTerms.length} sign${dueTerms.length === 1 ? '' : 's'} due: ${previewList}`,
              url: '/app/practice',
            }
          : null

      const sent = emailDelivered || Boolean(pushNotification)
      return res.json({
        sent,
        channel,
        emailDelivered,
        emailConfigured: Boolean(mailer.configured),
        dueCount: dueTerms.length,
        dueTerms: dueTerms.slice(0, 8),
        lastSentAt: sentAt.toISOString(),
        notification: pushNotification,
        message: emailDelivered
          ? `Review reminder sent to ${req.user.email} for ${dueTerms.length} due sign${dueTerms.length === 1 ? '' : 's'}.`
          : pushNotification
            ? `Push reminder ready for ${dueTerms.length} due sign${dueTerms.length === 1 ? '' : 's'}.`
            : 'Email delivery is not configured on this server; switch to Browser Push or configure RESEND_API_KEY.',
      })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  router.put('/progress/:lessonId', requireAuth, async (req, res, next) => {
    try {
      const lesson = lessons.find((item) => item.id === req.params.lessonId)
      if (!lesson) {
        return res.status(404).json({ message: 'Lesson not found.' })
      }
      const input = progressSchema.parse(req.body)
      const config = getLevelConfig(input.level)
      const allowedTerms = new Set([...lesson.words.map((word) => word.term), ...(lesson.sentences || []).map((sentence) => sentence.term)])
      if (input.incorrectTerms.some((term) => !allowedTerms.has(term))) {
        return res.status(400).json({ message: 'Review terms must belong to this lesson.' })
      }
      if (input.testedTerms && input.testedTerms.some((term) => !allowedTerms.has(term))) {
        return res.status(400).json({ message: 'Tested terms must belong to this lesson.' })
      }
      if (input.correctTerms && input.correctTerms.some((term) => !allowedTerms.has(term))) {
        return res.status(400).json({ message: 'Correct terms must belong to this lesson.' })
      }
      if (input.correctTerms?.length && !input.testedTerms?.length) {
        return res.status(400).json({ message: 'Correct terms require the set of tested terms.' })
      }
      if (input.correctTerms?.some((term) => !input.testedTerms?.includes(term))) {
        return res.status(400).json({ message: 'Correct terms must have been tested.' })
      }
      if (config.level > 1 && config.level !== 51) {
        const existing = (await store.getProgress(req.user.id)).map(decorateProgressRecord)
        const previous = existing.find(
          (/** @type {import('../types.js').ProgressRecord} */ item) => item.sessionId === lesson.id && item.level === config.level - 1,
        )
        if (!previous?.completed) return res.status(403).json({ message: `Master level ${config.level - 1} before starting this level.` })
      }
      // Only credit terms explicitly reported as tested and correct; never infer
      // correctness from lesson membership or the absence of an incorrect term.
      const candidateTerms = input.correctTerms || []
      const correctTerms =
        input.score >= 70 && candidateTerms.length > 0
          ? [...new Set(candidateTerms)].filter((t) => allowedTerms.has(t) && !input.incorrectTerms.includes(t))
          : []
      const progress = await store.saveProgress(req.user.id, progressKey(lesson.id, config.level), {
        ...input,
        correctTerms,
        masteryScore: config.masteryScore,
        xpReward: config.xpReward,
        sessionId: lesson.id,
        level: config.level,
      })
      return res.json({ progress: decorateProgressRecord(progress), masteryScore: config.masteryScore, xpReward: config.xpReward })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  return router
}
