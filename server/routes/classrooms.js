import express from 'express'
import { z } from 'zod'
import { isMongoId } from '../helpers.js'
import { lessons } from '../data/lessons.js'

const validLessonSlugs = new Set(lessons.map((lesson) => lesson.slug))

const classroomCreateSchema = z.object({
  name: z.string().min(2).max(100),
  assignedLessons: z
    .array(
      z.object({
        slug: z.string().refine((slug) => validLessonSlugs.has(slug), 'Invalid lesson curriculum slug'),
        title: z.string(),
        dueAt: z
          .string()
          .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date')
          .optional(),
      }),
    )
    .default([]),
})

const classroomJoinSchema = z.object({
  code: z.string().min(4).max(20),
})

const customCurriculumSchema = z.object({
  title: z.string().min(2).max(100),
  description: z.string().max(500).default(''),
  terms: z.array(z.string().min(1)).min(1).max(50),
  passThreshold: z.number().int().min(50).max(100).default(80),
  timeLimitSeconds: z.number().int().min(10).max(300).default(60),
  notes: z.string().max(500).default(''),
})

/**
 * @param {{
 *   store: import('../store.js').DataStore,
 *   requireAuth: import('express').RequestHandler,
 *   joinLimiter: import('express').RequestHandler,
 *   generalLimiter?: import('express').RequestHandler
 * }} options
 */
export function createClassroomsRouter({ store, requireAuth, joinLimiter, generalLimiter }) {
  const router = express.Router()
  /** @type {import('express').RequestHandler} */
  const rateLimit = generalLimiter || ((_req, _res, next) => next())

  // GET /api/classrooms/curricula - list custom curricula authored by teacher
  router.get('/curricula', requireAuth, rateLimit, async (req, res, next) => {
    try {
      const isTeacher =
        req.user.role === 'teacher' ||
        req.user.role === 'verified_reviewer' ||
        req.user.role === 'admin' ||
        Boolean(req.user.isVerifiedReviewer)
      if (!isTeacher) return res.status(403).json({ message: 'Teacher access required.' })
      const curricula = await store.getCurriculaForTeacher(req.user.id)
      return res.json({ curricula })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // POST /api/classrooms/curricula - create a teacher-controlled custom curriculum
  router.post('/curricula', requireAuth, rateLimit, async (req, res, next) => {
    try {
      const isTeacher =
        req.user.role === 'teacher' ||
        req.user.role === 'verified_reviewer' ||
        req.user.role === 'admin' ||
        Boolean(req.user.isVerifiedReviewer)
      if (!isTeacher) return res.status(403).json({ message: 'Teacher access required.' })
      const input = customCurriculumSchema.parse(req.body)
      const curriculum = await store.createCurriculum({
        ...input,
        teacherId: req.user.id,
        teacherName: req.user.name,
      })
      return res.status(201).json({ curriculum, message: 'Custom curriculum created successfully.' })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // POST /api/classrooms/curricula/:id/assign - assign custom curriculum to a classroom
  router.post('/curricula/:id/assign', requireAuth, rateLimit, async (req, res, next) => {
    try {
      const isTeacher =
        req.user.role === 'teacher' ||
        req.user.role === 'verified_reviewer' ||
        req.user.role === 'admin' ||
        Boolean(req.user.isVerifiedReviewer)
      if (!isTeacher) return res.status(403).json({ message: 'Teacher access required.' })

      const { classroomId } = z.object({ classroomId: z.string().min(1) }).parse(req.body)
      const curriculumId = req.params.id

      if (store.mode === 'mongodb') {
        if (!isMongoId(curriculumId) || !isMongoId(classroomId)) {
          return res.status(404).json({ message: 'Curriculum or classroom not found.' })
        }
      }

      const [curriculum, classroom] = await Promise.all([store.getCurriculumById(curriculumId), store.getClassroomById(classroomId)])

      if (!curriculum || !classroom) {
        return res.status(404).json({ message: 'Curriculum or classroom not found.' })
      }

      const isAdmin = req.user.role === 'admin'
      const ownsCurriculum = String(curriculum.teacherId) === String(req.user.id) || isAdmin
      const ownsClassroom = String(classroom.teacherId) === String(req.user.id) || isAdmin

      if (!ownsCurriculum || !ownsClassroom) {
        return res.status(403).json({ message: 'You can only assign your own curricula to classrooms you own.' })
      }

      const result = await store.assignCurriculumToClassroom(curriculumId, classroomId)
      if (!result) return res.status(404).json({ message: 'Curriculum or classroom not found.' })

      return res.json({
        message: 'Curriculum assigned to classroom successfully.',
        classroom: result.classroom,
      })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // POST /api/classrooms - create classroom (teachers and verified reviewers only, rate-limited)
  router.post('/', requireAuth, rateLimit, async (req, res, next) => {
    try {
      const isTeacher = req.user.role === 'teacher' || req.user.role === 'verified_reviewer' || Boolean(req.user.isVerifiedReviewer)

      if (!isTeacher) {
        return res.status(403).json({ message: 'Only teachers can create classrooms.' })
      }

      const input = classroomCreateSchema.parse(req.body)
      const classroom = await store.createClassroom({
        name: input.name,
        teacherId: req.user.id,
        teacherName: req.user.name,
        assignedLessons: input.assignedLessons,
      })
      return res.status(201).json({ classroom })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // POST /api/classrooms/join - join classroom using code (rate-limited against brute force)
  router.post('/join', requireAuth, joinLimiter, async (req, res, next) => {
    try {
      const input = classroomJoinSchema.parse(req.body)
      const classroom = await store.joinClassroom({
        code: input.code,
        studentId: req.user.id,
      })
      if (!classroom) return res.status(404).json({ message: 'No classroom matches that invite code.' })
      return res.json({ classroom, message: `Successfully joined ${classroom.name}` })
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues[0].message })
      next(error)
    }

    return undefined
  })

  // GET /api/classrooms - list user's classrooms
  router.get('/', requireAuth, rateLimit, async (req, res, next) => {
    try {
      const classrooms = await store.getClassroomsForUser(req.user.id)
      return res.json({ classrooms })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // GET /api/classrooms/:id/report - teacher progress report for a classroom
  router.get('/:id/report', requireAuth, rateLimit, async (req, res, next) => {
    try {
      if (store.mode === 'mongodb' && !isMongoId(req.params.id)) {
        return res.status(404).json({ message: 'Classroom not found.' })
      }
      const { status, report } = await store.getClassroomProgressReport(String(req.params.id), req.user.id, req.user.role)
      if (status === 404) return res.status(404).json({ message: 'Classroom not found.' })
      if (status === 403) return res.status(403).json({ message: 'Only the classroom teacher can view progress reports.' })
      return res.json({ report })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  // GET /api/classrooms/:id - classroom details & teacher insights
  router.get('/:id', requireAuth, rateLimit, async (req, res, next) => {
    try {
      if (store.mode === 'mongodb' && !isMongoId(req.params.id)) {
        return res.status(404).json({ message: 'Classroom not found.' })
      }
      const details = await store.getClassroomDetails(req.params.id, req.user.id)
      if (!details) return res.status(404).json({ message: 'Classroom not found.' })
      return res.json({ classroom: details })
    } catch (error) {
      next(error)
    }

    return undefined
  })

  return router
}
