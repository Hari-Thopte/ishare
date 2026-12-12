import express from 'express'
import { z } from 'zod'
import { isMongoId } from '../helpers.js'

const singlePointSchema = z.object({
  x: z.number().min(-10).max(10),
  y: z.number().min(-10).max(10),
  z: z.number().min(-10).max(10).optional(),
  visibility: z.number().min(0).max(1).optional(),
})

const landmarkPointSchema = z
  .union([
    singlePointSchema.passthrough(),
    z
      .object({
        frame: z.number(),
        timestamp: z.number().optional(),
        hands: z.array(z.union([singlePointSchema.passthrough(), z.array(singlePointSchema.passthrough())])).optional(),
      })
      .passthrough(),
    z
      .object({
        frame: z.number().optional(),
        timestamp: z.number().optional(),
        hands: z.array(z.union([singlePointSchema.passthrough(), z.array(singlePointSchema.passthrough())])).min(1),
      })
      .passthrough(),
    z
      .object({
        frame: z.number().optional(),
        timestamp: z.number(),
        hands: z.array(z.union([singlePointSchema.passthrough(), z.array(singlePointSchema.passthrough())])).optional(),
      })
      .passthrough(),
  ])
  .refine(
    (obj) =>
      Object.keys(obj).length > 0 &&
      (('x' in obj && 'y' in obj) ||
        'frame' in obj ||
        'timestamp' in obj ||
        ('hands' in obj && Array.isArray(obj.hands) && obj.hands.length > 0)),
    'Empty or unformatted landmark objects are not accepted',
  )

const contributionSubmissionSchema = z.object({
  term: z.string().min(1).max(100),
  contributorRole: z.enum(['deaf_native_signer', 'certified_educator', 'community_member']).default('deaf_native_signer'),
  consent: z.literal(true),
  allowPublicTraining: z.boolean().default(true),
  landmarks: z.array(landmarkPointSchema).min(5).max(500),
  notes: z.string().max(500).default(''),
})

const reviewContributionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  feedback: z.string().max(500).default(''),
})

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   requireAuth: import('express').RequestHandler,
 *   generalLimiter: import('express').RequestHandler
 * }} options
 */
export function createContributionsRouter({ store, requireAuth, generalLimiter }) {
  const router = express.Router()

  // POST /api/contributions - submit sign recording
  router.post('/', requireAuth, generalLimiter, async (req, res, next) => {
    try {
      const input = contributionSubmissionSchema.parse(req.body)
      const contribution = await store.createContribution({
        contributorId: req.user.id,
        contributorName: req.user.name,
        term: input.term,
        contributorRole: input.contributorRole,
        consentRecord: {
          granted: input.consent,
          termsVersion: '1.0',
          capturedAt: new Date(),
          allowPublicTraining: input.allowPublicTraining,
        },
        landmarks: input.landmarks,
        notes: input.notes,
      })
      return res.status(201).json({ contribution })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // GET /api/contributions - requires auth; reviewers see all unless ?mine=true, normal users see their own
  router.get('/', requireAuth, generalLimiter, async (req, res, next) => {
    try {
      const isReviewer = Boolean(req.user.isVerifiedReviewer || req.user.role === 'verified_reviewer')
      const { status, term, mine } = req.query
      const ownOnly = mine === 'true' || !isReviewer
      const contributions = await store.getContributions({
        status: status ? String(status) : undefined,
        term: term ? String(term) : undefined,
        contributorId: ownOnly ? String(req.user.id) : undefined,
      })
      return res.json({ contributions })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // PATCH /api/contributions/:id/review - reviewer approval/rejection
  router.patch('/:id/review', requireAuth, generalLimiter, async (req, res, next) => {
    try {
      if (store.mode === 'mongodb' && !isMongoId(req.params.id)) {
        return res.status(404).json({ message: 'Contribution not found.' })
      }
      const isReviewer = Boolean(req.user.isVerifiedReviewer || req.user.role === 'verified_reviewer')
      if (!isReviewer) {
        return res.status(403).json({ message: 'Only verified reviewers can review contributions.' })
      }
      const input = reviewContributionSchema.parse(req.body)
      const updated = await store.reviewContribution(req.params.id, {
        status: input.status,
        reviewedBy: req.user.id,
        reviewerName: req.user.name,
        feedback: input.feedback,
      })
      if (!updated) return res.status(404).json({ message: 'Contribution not found.' })
      return res.json({ contribution: updated })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      const errObj = /** @type {any} */ (error)
      if (errObj?.statusCode === 403) return res.status(403).json({ message: errObj.message })
      if (errObj?.statusCode === 400 || errObj?.message?.includes('already approved')) {
        return res.status(400).json({ message: errObj.message })
      }
      next(error)
    }

    return undefined
  })

  return router
}
