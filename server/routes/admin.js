import { timingSafeEqual } from 'node:crypto'
import express from 'express'
import { z } from 'zod'
import { isMongoId } from '../helpers.js'
import { publicUser } from '../store.js'

const roleUpdateSchema = z.object({
  targetUserId: z.string().min(1),
  role: z.enum(['learner', 'teacher', 'verified_reviewer', 'admin']),
  reason: z.string().max(200).default('Role update via admin console'),
  // Role changes require both an administrator session and an explicit
  // second-factor secret.  Keep this required so a missing field cannot
  // silently weaken the policy when ADMIN_SECRET is configured.
  adminSecret: z.string().min(1).max(512),
})

function hasValidAdminSecret(/** @type {string | undefined} */ provided, /** @type {string | undefined} */ configured) {
  if (!provided || !configured) return false
  const a = Buffer.from(String(provided))
  const b = Buffer.from(String(configured))
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   requireAuth: import('express').RequestHandler,
 *   authLimiter: import('express').RequestHandler
 * }} options
 */
export function createAdminRouter({ store, requireAuth, authLimiter }) {
  const router = express.Router()

  // GET /api/admin/roles - retrieve users and audit logs (admins only)
  router.get('/roles', requireAuth, async (req, res, next) => {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Administrator access required.' })
      }

      const users = await store.getAllUsers()
      const auditLogs = await store.getAuditLogs()
      return res.json({ users, auditLogs })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // POST /api/admin/roles - promote/demote user role and log to audit trail (administrator session + ADMIN_SECRET)
  router.post('/roles', requireAuth, authLimiter, async (req, res, next) => {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Administrator access required.' })
      }

      const input = roleUpdateSchema.parse(req.body)

      const configuredSecret = process.env.ADMIN_SECRET
      if (!hasValidAdminSecret(input.adminSecret, configuredSecret)) {
        return res.status(403).json({ message: 'Admin secret is invalid or not configured.' })
      }

      if (store.mode === 'mongodb' && !isMongoId(input.targetUserId)) {
        return res.status(404).json({ message: 'Target user not found.' })
      }

      const targetUser = await store.findUserById(input.targetUserId)
      if (!targetUser) return res.status(404).json({ message: 'Target user not found.' })

      if (String(input.targetUserId) === String(req.user.id) && input.role !== 'admin') {
        return res.status(400).json({ message: 'Administrators cannot demote their own account.' })
      }

      const previousRole = targetUser.role
      let updatedUser
      if (targetUser.role === 'admin' && input.role !== 'admin') {
        try {
          updatedUser = await store.demoteAdminSafely(input.targetUserId, input.role)
        } catch (err) {
          if (err instanceof Error && err.statusCode === 400) return res.status(400).json({ message: err.message })
          throw err
        }
      } else {
        updatedUser = await store.setUserRole(input.targetUserId, input.role)
      }

      const auditEntry = await store.logAuditEvent({
        action: 'role_changed',
        actorId: req.user.id,
        actorName: req.user.name,
        targetUserId: input.targetUserId,
        targetUserName: targetUser.name,
        previousRole,
        newRole: input.role,
        reason: input.reason,
      })

      return res.json({
        message: `Role for ${targetUser.name} updated to ${input.role}.`,
        user: publicUser(updatedUser),
        auditEntry,
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  return router
}
