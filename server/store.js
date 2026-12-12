import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { lessons } from './data/lessons.js'
import { isMongoId } from './helpers.js'

export const MASTERY_SCORE = 75
export const LEITNER_INTERVALS = Object.freeze(/** @type {Record<number, number>} */ ({ 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 }))

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    streak: { type: Number, default: 0 },
    xp: { type: Number, default: 0 },
    activityDates: { type: [String], default: [] },
    emailVerified: { type: Boolean, default: false },
    isVerifiedReviewer: { type: Boolean, default: false },
    role: { type: String, enum: ['learner', 'teacher', 'verified_reviewer', 'admin'], default: 'learner' },
    verificationNonce: { type: String, default: null },
    passwordResetNonce: { type: String, default: null },
    reviewReminders: {
      enabled: { type: Boolean, default: false },
      channel: { type: String, enum: ['email', 'push', 'both'], default: 'email' },
      reminderHour: { type: Number, min: 0, max: 23, default: 19 },
      pushEndpoint: { type: String, default: null },
      lastSentAt: { type: Date, default: null },
    },
  },
  { timestamps: true },
)

const progressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    lessonId: { type: String, required: true },
    sessionId: { type: String, required: true },
    level: { type: Number, min: 1, max: 100, default: 1 },
    completed: { type: Boolean, default: false },
    score: { type: Number, min: 0, max: 100, default: 0 },
    lastScore: { type: Number, min: 0, max: 100, default: 0 },
    attempts: { type: Number, min: 0, default: 0 },
    xp: { type: Number, min: 0, default: 0 },
    practicedAt: { type: Date, default: Date.now },
    masteredAt: { type: Date, default: null },
    incorrectTerms: { type: [String], default: [] },
    reviewLevel: { type: Number, min: 0, max: 5, default: 0 },
    nextReviewAt: { type: Date, default: null },
    attemptHistory: {
      type: [{ score: Number, practicedAt: Date, incorrectTerms: [String] }],
      default: [],
    },
  },
  { timestamps: true },
)
progressSchema.index({ userId: 1, lessonId: 1 }, { unique: true })

const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
)

const eventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    name: { type: String, required: true },
    path: { type: String, default: '' },
    properties: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now, expires: 90 * 24 * 60 * 60 },
  },
  { versionKey: false },
)

const reviewItemSchema = new mongoose.Schema(
  {
    reviewerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reviewerName: { type: String, required: true },
    status: { type: String, enum: ['approved', 'rejected'], required: true },
    feedback: { type: String, default: '' },
    reviewedAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const contributionSchema = new mongoose.Schema(
  {
    term: { type: String, required: true, trim: true },
    contributorId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    contributorName: { type: String, required: true },
    contributorRole: {
      type: String,
      enum: ['deaf_native_signer', 'certified_educator', 'community_member'],
      default: 'deaf_native_signer',
    },
    consentRecord: {
      granted: { type: Boolean, default: true },
      termsVersion: { type: String, default: '1.0' },
      capturedAt: { type: Date, default: Date.now },
      allowPublicTraining: { type: Boolean, default: true },
    },
    landmarks: { type: [mongoose.Schema.Types.Mixed], default: [] },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    reviewedAt: { type: Date, default: null },
    feedback: { type: String, default: '' },
    reviews: { type: [reviewItemSchema], default: [] },
    approvalsCount: { type: Number, default: 0 },
    requiredApprovals: { type: Number, default: 2 },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

const classroomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    teacherName: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    assignedLessons: { type: [{ slug: String, title: String, dueAt: Date }], default: [] },
    students: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] },
  },
  { timestamps: true },
)

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    actorId: { type: String, required: true },
    actorName: { type: String, default: '' },
    targetUserId: { type: String, required: true },
    targetUserName: { type: String, default: '' },
    previousRole: { type: String, default: '' },
    newRole: { type: String, default: '' },
    reason: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
)

const signReviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    term: { type: String, required: true },
    mistakeCount: { type: Number, default: 1 },
    leitnerBox: { type: Number, min: 1, max: 5, default: 1 },
    intervalDays: { type: Number, default: 1 },
    nextReviewDate: { type: Date, default: Date.now },
    lastReviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
)
signReviewSchema.index({ userId: 1, term: 1 }, { unique: true })

const curriculumSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    teacherId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    teacherName: { type: String, required: true },
    terms: { type: [String], default: [] },
    passThreshold: { type: Number, min: 50, max: 100, default: 80 },
    timeLimitSeconds: { type: Number, min: 10, max: 300, default: 60 },
    notes: { type: String, default: '' },
    assignedClassroomIds: { type: [String], default: [] },
  },
  { timestamps: true },
)

/** @type {mongoose.Model<any>} */
const User = mongoose.models.User || mongoose.model('User', userSchema)
/** @type {mongoose.Model<any>} */
const Progress = mongoose.models.Progress || mongoose.model('Progress', progressSchema)
/** @type {mongoose.Model<any>} */
const Session = mongoose.models.Session || mongoose.model('Session', sessionSchema)
/** @type {mongoose.Model<any>} */
const Event = mongoose.models.Event || mongoose.model('Event', eventSchema)
/** @type {mongoose.Model<any>} */
const Contribution = mongoose.models.Contribution || mongoose.model('Contribution', contributionSchema)
/** @type {mongoose.Model<any>} */
const Classroom = mongoose.models.Classroom || mongoose.model('Classroom', classroomSchema)
/** @type {mongoose.Model<any>} */
const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema)
/** @type {mongoose.Model<any>} */
const SignReview = mongoose.models.SignReview || mongoose.model('SignReview', signReviewSchema)
/** @type {mongoose.Model<any>} */
const Curriculum = mongoose.models.Curriculum || mongoose.model('Curriculum', curriculumSchema)
const systemLockSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    owner: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'system_locks' },
)
/** @type {mongoose.Model<any>} */
const SystemLock = mongoose.models.SystemLock || mongoose.model('SystemLock', systemLockSchema)

export class DataStore {
  constructor() {
    this.mode = 'memory'
    this.users = /** @type {any[]} */ ([])
    this.progress = /** @type {any[]} */ ([])
    this.sessions = /** @type {any[]} */ ([])
    this.events = /** @type {any[]} */ ([])
    this.contributions = /** @type {any[]} */ ([])
    this.classrooms = /** @type {any[]} */ ([])
    this.auditLogs = /** @type {any[]} */ ([])
    this.signReviews = /** @type {any[]} */ ([])
    this.curricula = /** @type {any[]} */ ([])
  }

  async connect(/** @type {any} */ uri = undefined) {
    if (uri) {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
      this.mode = 'mongodb'
      return
    }

    if (process.env.NODE_ENV === 'production') {
      throw new Error('Production requires a persistent database; in-memory store and demo account are disabled in production.')
    }

    const passwordHash = await bcrypt.hash('demo1234', 10)
    const activityDates = Array.from({ length: 4 }, (_, index) => toDateKey(Date.now() - index * 86400000))
    this.users.push({
      id: 'demo-user',
      name: 'Ishare Learner',
      email: 'demo@ishare.app',
      passwordHash,
      streak: 4,
      xp: 30,
      activityDates,
      emailVerified: true,
    })
    const now = new Date()
    this.progress.push({
      userId: 'demo-user',
      lessonId: 'greetings:level:1',
      sessionId: 'greetings',
      level: 1,
      completed: true,
      score: 100,
      lastScore: 100,
      attempts: 1,
      xp: 30,
      practicedAt: now,
      masteredAt: now,
      incorrectTerms: [],
      reviewLevel: 0,
      nextReviewAt: addDays(now, 1),
      attemptHistory: [{ score: 100, practicedAt: now, incorrectTerms: [] }],
    })
  }

  async disconnect() {
    if (this.mode === 'mongodb') await mongoose.disconnect()
  }

  async createUser(/** @type {any} */ { name, email, passwordHash, isVerifiedReviewer = false, role = 'learner' }) {
    if (this.mode === 'mongodb') {
      const user = await User.create({
        name,
        email,
        passwordHash,
        isVerifiedReviewer: Boolean(isVerifiedReviewer || role === 'verified_reviewer'),
        role,
      })
      return this.normalizeUser(user)
    }
    if (this.users.some((user) => user.email === email)) {
      const error = new Error('An account with this email already exists.')
      error.code = 11000
      throw error
    }
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      streak: 0,
      xp: 0,
      activityDates: [],
      emailVerified: false,
      isVerifiedReviewer: Boolean(isVerifiedReviewer || role === 'verified_reviewer'),
      role,
      verificationNonce: null,
      passwordResetNonce: null,
    }
    this.users.push(user)
    return user
  }

  async setVerifiedReviewer(/** @type {any} */ userId, isVerified = true) {
    if (this.mode === 'mongodb') {
      const user = await User.findByIdAndUpdate(userId, { isVerifiedReviewer: isVerified }, { new: true })
      return this.normalizeUser(user)
    }
    const user = this.users.find((u) => u.id === userId)
    if (user) {
      user.isVerifiedReviewer = isVerified
    }
    return user || null
  }

  async setUserRole(/** @type {any} */ userId, /** @type {any} */ role) {
    const isVerified = role === 'verified_reviewer'
    if (this.mode === 'mongodb') {
      if (!isMongoId(userId)) return null
      const user = await User.findByIdAndUpdate(userId, { role, isVerifiedReviewer: isVerified }, { new: true })
      return this.normalizeUser(user)
    }
    const user = this.users.find((u) => u.id === userId)
    if (user) {
      user.role = role
      user.isVerifiedReviewer = isVerified
    }
    return user || null
  }

  async withRoleLock(/** @type {any} */ fn) {
    if (this.mode === 'mongodb') {
      const lockId = 'role_demotion_lock'
      const lockOwner = `${process.pid}-${crypto.randomUUID()}`
      const timeoutMs = 8000
      const start = Date.now()
      let acquired = false

      while (Date.now() - start < timeoutMs) {
        const now = new Date()
        const expiresAt = new Date(now.getTime() + 6000)
        try {
          const result = await SystemLock.findOneAndUpdate(
            {
              _id: lockId,
              $or: [{ expiresAt: { $lt: now } }, { owner: lockOwner }],
            },
            { $set: { owner: lockOwner, expiresAt } },
            { upsert: true, returnDocument: 'after' },
          )
          if (result && result.owner === lockOwner) {
            acquired = true
            break
          }
        } catch {
          // If upsert hit duplicate key race from concurrent process, wait and retry
        }
        await new Promise((r) => setTimeout(r, 50))
      }

      if (!acquired) {
        const error = new Error('Could not acquire distributed role lock. Please retry.')
        error.statusCode = 409
        throw error
      }

      try {
        return await fn()
      } finally {
        await SystemLock.deleteOne({ _id: lockId, owner: lockOwner }).catch(() => {})
      }
    }

    const prev = this._roleLock || Promise.resolve()
    let resolveLock = /** @type {(value?: any) => void} */ (() => {})
    const current = new Promise((resolve) => {
      resolveLock = resolve
    })
    this._roleLock = current
    try {
      await prev
      return await fn()
    } finally {
      resolveLock()
    }
  }

  async demoteAdminSafely(/** @type {any} */ userId, /** @type {any} */ newRole) {
    return this.withRoleLock(async () => {
      const isVerified = newRole === 'verified_reviewer'
      if (this.mode === 'mongodb') {
        if (!isMongoId(userId)) return null
        const target = await User.findById(userId)
        if (!target) return null
        if (target.role !== 'admin') {
          return this.setUserRole(userId, newRole)
        }
        const adminCount = await User.countDocuments({ role: 'admin' })
        if (adminCount <= 1) {
          const error = new Error('Cannot demote the last remaining administrator.')
          error.statusCode = 400
          throw error
        }
        const user = await User.findByIdAndUpdate(userId, { role: newRole, isVerifiedReviewer: isVerified }, { new: true })
        return this.normalizeUser(user)
      }

      const target = this.users.find((u) => u.id === userId)
      if (!target) return null
      if (target.role !== 'admin') {
        return this.setUserRole(userId, newRole)
      }
      const adminCount = this.users.filter((u) => u.role === 'admin').length
      if (adminCount <= 1) {
        const error = new Error('Cannot demote the last remaining administrator.')
        error.statusCode = 400
        throw error
      }
      target.role = newRole
      target.isVerifiedReviewer = isVerified
      return target
    })
  }

  async findUserByEmail(/** @type {any} */ email) {
    if (this.mode === 'mongodb') return this.normalizeUser(await User.findOne({ email }))
    return this.users.find((user) => user.email === email) || null
  }

  async findUserById(/** @type {any} */ id) {
    if (this.mode === 'mongodb') {
      if (!isMongoId(id)) return null
      return this.normalizeUser(await User.findById(id))
    }
    return this.users.find((user) => user.id === id) || null
  }

  async getAllUsers() {
    if (this.mode === 'mongodb') {
      const users = await User.find({}).lean()
      return users.map((/** @type {any} */ u) => publicUser(this.normalizeUser(u)))
    }
    return this.users.map(publicUser)
  }

  async countAdmins() {
    if (this.mode === 'mongodb') {
      return User.countDocuments({ role: 'admin' })
    }
    return this.users.filter((u) => u.role === 'admin').length
  }

  async getProgress(/** @type {any} */ userId) {
    if (this.mode === 'mongodb') {
      const rows = await Progress.find({ userId }).lean()
      return rows.map((/** @type {any} */ row) => ({ ...row, id: String(row._id), userId: String(row.userId) }))
    }
    return this.progress.filter((row) => row.userId === userId)
  }

  async createSession(/** @type {any} */ userId, /** @type {any} */ tokenHash, /** @type {any} */ expiresAt) {
    if (this.mode === 'mongodb') {
      const session = await Session.create({ userId, tokenHash, expiresAt })
      return { id: String(session._id), userId: String(session.userId), tokenHash: session.tokenHash, expiresAt: session.expiresAt }
    }
    const session = { id: crypto.randomUUID(), userId, tokenHash, expiresAt }
    this.sessions.push(session)
    return session
  }

  async consumeSession(/** @type {any} */ tokenHash) {
    if (this.mode === 'mongodb') {
      const session = await Session.findOneAndDelete({ tokenHash, expiresAt: { $gt: new Date() } }).lean()
      return session ? { ...session, id: String(session._id), userId: String(session.userId) } : null
    }
    const index = this.sessions.findIndex((session) => session.tokenHash === tokenHash && new Date(session.expiresAt) > new Date())
    if (index < 0) return null
    return this.sessions.splice(index, 1)[0]
  }

  async deleteSession(/** @type {any} */ tokenHash) {
    if (this.mode === 'mongodb') return Session.deleteOne({ tokenHash })
    this.sessions = this.sessions.filter((session) => session.tokenHash !== tokenHash)
  }

  async deleteUser(/** @type {any} */ userId) {
    if (this.mode === 'mongodb') {
      await Promise.all([
        User.deleteOne({ _id: userId }),
        Progress.deleteMany({ userId }),
        Session.deleteMany({ userId }),
        Event.deleteMany({ userId }),
        Contribution.deleteMany({ contributorId: userId }),
        Contribution.updateMany({ 'reviews.reviewerId': userId }, { $pull: { reviews: { reviewerId: userId } } }),
        Classroom.deleteMany({ teacherId: userId }),
        Classroom.updateMany({ students: userId }, { $pull: { students: userId } }),
        Curriculum.deleteMany({ teacherId: userId }),
        SignReview.deleteMany({ userId }),
      ])
      return
    }
    this.users = this.users.filter((user) => user.id !== userId)
    this.progress = this.progress.filter((row) => row.userId !== userId)
    this.sessions = this.sessions.filter((session) => session.userId !== userId)
    this.events = this.events.filter((event) => event.userId !== userId)
    this.contributions = this.contributions.filter((c) => c.contributorId !== String(userId))
    this.contributions.forEach((c) => {
      c.reviews = (c.reviews || []).filter((/** @type {any} */ r) => String(r.reviewerId) !== String(userId))
    })
    this.curricula = this.curricula.filter((c) => String(c.teacherId) !== String(userId))
    this.signReviews = this.signReviews.filter((r) => String(r.userId) !== String(userId))
    this.classrooms = this.classrooms.filter((c) => c.teacherId !== String(userId))
    this.classrooms.forEach((c) => {
      c.students = (c.students || []).filter((/** @type {any} */ id) => id !== String(userId))
    })
    this.curricula = this.curricula.filter((c) => String(c.teacherId) !== String(userId))
  }

  async saveEvent(/** @type {any} */ userId, /** @type {any} */ event) {
    if (this.mode === 'mongodb') {
      const saved = await Event.create({ userId, ...event })
      return { ...saved.toObject(), id: String(saved._id), userId: String(saved.userId) }
    }
    const saved = { id: crypto.randomUUID(), userId, ...event, createdAt: new Date() }
    this.events.push(saved)
    return saved
  }

  async getEvents(/** @type {any} */ userId) {
    if (this.mode === 'mongodb') return Event.find({ userId }).sort({ createdAt: -1 }).limit(1000).lean()
    return this.events.filter((event) => event.userId === userId)
  }

  async setUserNonce(/** @type {any} */ userId, /** @type {any} */ field, /** @type {any} */ nonce) {
    if (!['verificationNonce', 'passwordResetNonce'].includes(field)) throw new Error('Invalid account token field.')
    if (this.mode === 'mongodb') return this.normalizeUser(await User.findByIdAndUpdate(userId, { [field]: nonce }, { new: true }))
    const user = this.users.find((item) => item.id === userId)
    if (user) user[field] = nonce
    return user || null
  }

  async verifyEmail(/** @type {any} */ userId, /** @type {any} */ nonce) {
    if (this.mode === 'mongodb') {
      const user = await User.findOneAndUpdate(
        { _id: userId, verificationNonce: nonce },
        { emailVerified: true, verificationNonce: null },
        { new: true },
      )
      return this.normalizeUser(user)
    }
    const user = this.users.find((item) => item.id === userId && item.verificationNonce === nonce)
    if (!user) return null
    user.emailVerified = true
    user.verificationNonce = null
    return user
  }

  async resetPassword(/** @type {any} */ userId, /** @type {any} */ nonce, /** @type {any} */ passwordHash) {
    if (this.mode === 'mongodb') {
      const user = await User.findOneAndUpdate(
        { _id: userId, passwordResetNonce: nonce },
        { passwordHash, passwordResetNonce: null },
        { new: true },
      )
      if (user) await Session.deleteMany({ userId })
      return this.normalizeUser(user)
    }
    const user = this.users.find((item) => item.id === userId && item.passwordResetNonce === nonce)
    if (!user) return null
    user.passwordHash = passwordHash
    user.passwordResetNonce = null
    this.sessions = this.sessions.filter((session) => session.userId !== userId)
    return user
  }

  /**
   * @param {string} userId
   * @param {string} lessonId
   * @param {{ score: number, incorrectTerms?: string[], correctTerms?: string[], masteryScore?: number, xpReward?: number, sessionId?: string, level?: number }} options
   */
  async saveProgress(
    userId,
    lessonId,
    { score, incorrectTerms = [], correctTerms = [], masteryScore = MASTERY_SCORE, xpReward = 100, sessionId = lessonId, level = 1 },
  ) {
    const safeScore = Math.max(0, Math.min(100, Number(score) || 0))
    const mastered = safeScore >= masteryScore
    const earnedXp = mastered ? xpReward : Math.max(5, Math.round((xpReward * safeScore) / 400))
    const now = new Date()
    const activityDate = toDateKey(now)
    if (this.mode === 'mongodb') {
      const previous = await Progress.findOne({ userId, lessonId }).lean()
      const reviewLevel = mastered && previous?.completed ? Math.min((previous.reviewLevel || 0) + 1, 5) : 0
      const nextReviewAt = addDays(now, reviewIntervals[reviewLevel])
      const setFields = /** @type {Record<string, any>} */ ({
        lastScore: safeScore,
        practicedAt: now,
        incorrectTerms,
        reviewLevel,
        nextReviewAt,
        sessionId,
        level,
      })
      if (mastered) {
        setFields.completed = true
        if (!previous?.masteredAt) setFields.masteredAt = now
      }
      const row = await Progress.findOneAndUpdate(
        { userId, lessonId },
        {
          $set: setFields,
          $max: { score: safeScore, xp: earnedXp },
          $inc: { attempts: 1 },
          $setOnInsert: { userId, lessonId },
          $push: { attemptHistory: { $each: [{ score: safeScore, practicedAt: now, incorrectTerms }], $slice: -20 } },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).lean()
      const totalXp = await Progress.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(userId) } },
        { $group: { _id: null, xp: { $sum: '$xp' } } },
      ])
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        { $set: { xp: totalXp[0]?.xp || 0 }, $addToSet: { activityDates: activityDate } },
        { new: true },
      ).lean()
      const streak = calculateStreak(updatedUser?.activityDates || [])
      await User.findByIdAndUpdate(userId, { streak })
      for (const term of incorrectTerms) {
        await SignReview.findOneAndUpdate(
          { userId, term },
          {
            $inc: { mistakeCount: 1 },
            $set: { leitnerBox: 1, intervalDays: 1, nextReviewDate: now, lastReviewedAt: now },
            $setOnInsert: { userId, term },
          },
          { upsert: true },
        )
      }
      for (const term of correctTerms) {
        const existingReview = await SignReview.findOne({ userId, term })
        if (existingReview) {
          const newBox = Math.min((existingReview.leitnerBox || 1) + 1, 5)
          const intervalDays = LEITNER_INTERVALS[newBox] || 30
          const nextReviewDate = new Date(now.getTime() + intervalDays * 86400000)
          await SignReview.updateOne({ userId, term }, { $set: { leitnerBox: newBox, intervalDays, nextReviewDate, lastReviewedAt: now } })
        }
      }
      return { ...row, id: String(row._id), userId: String(row.userId) }
    }
    const index = this.progress.findIndex((row) => row.userId === userId && row.lessonId === lessonId)
    const previous = index >= 0 ? this.progress[index] : null
    const reviewLevel = mastered && previous?.completed ? Math.min((previous.reviewLevel || 0) + 1, 5) : 0
    const row = {
      ...previous,
      userId,
      lessonId,
      sessionId,
      level,
      completed: Boolean(previous?.completed || mastered),
      score: Math.max(previous?.score || 0, safeScore),
      lastScore: safeScore,
      attempts: (previous?.attempts || 0) + 1,
      xp: Math.max(previous?.xp || 0, earnedXp),
      practicedAt: now,
      masteredAt: previous?.masteredAt || (mastered ? now : null),
      incorrectTerms,
      reviewLevel,
      nextReviewAt: addDays(now, reviewIntervals[reviewLevel]),
      attemptHistory: [...(previous?.attemptHistory || []), { score: safeScore, practicedAt: now, incorrectTerms }].slice(-20),
    }
    if (index >= 0) this.progress[index] = row
    else this.progress.push(row)
    for (const term of incorrectTerms) {
      const revIdx = this.signReviews.findIndex((r) => String(r.userId) === String(userId) && r.term === term)
      if (revIdx >= 0) {
        this.signReviews[revIdx].mistakeCount += 1
        this.signReviews[revIdx].leitnerBox = 1
        this.signReviews[revIdx].intervalDays = 1
        this.signReviews[revIdx].nextReviewDate = now
        this.signReviews[revIdx].lastReviewedAt = now
      } else {
        this.signReviews.push({
          userId: String(userId),
          term,
          mistakeCount: 1,
          leitnerBox: 1,
          intervalDays: 1,
          nextReviewDate: now,
          lastReviewedAt: now,
        })
      }
    }
    for (const term of correctTerms) {
      const revIdx = this.signReviews.findIndex((r) => String(r.userId) === String(userId) && r.term === term)
      if (revIdx >= 0) {
        const cur = this.signReviews[revIdx]
        const newBox = Math.min((cur.leitnerBox || 1) + 1, 5)
        const intervalDays = LEITNER_INTERVALS[newBox] || 30
        cur.leitnerBox = newBox
        cur.intervalDays = intervalDays
        cur.nextReviewDate = new Date(now.getTime() + intervalDays * 86400000)
        cur.lastReviewedAt = now
      }
    }
    const user = this.users.find((item) => item.id === userId)
    if (user) {
      user.activityDates = [...new Set([...(user.activityDates || []), activityDate])]
      user.streak = calculateStreak(user.activityDates)
      user.xp = this.progress.filter((item) => item.userId === userId).reduce((sum, item) => sum + (item.xp || 0), 0)
    }
    return row
  }

  async recordSignPractice(/** @type {any} */ userId, /** @type {any} */ term, correct = true) {
    const now = new Date()
    if (this.mode === 'mongodb') {
      const existing = await SignReview.findOne({ userId, term })
      let newBox = 1
      let intervalDays = 1
      if (correct) {
        newBox = Math.min((existing?.leitnerBox || 1) + 1, 5)
        intervalDays = LEITNER_INTERVALS[newBox] || 30
      }
      const nextReviewDate = new Date(now.getTime() + (correct ? intervalDays * 86400000 : 0))
      /** @type {Record<string, any>} */
      const updateDoc = {
        $set: { leitnerBox: newBox, intervalDays, nextReviewDate, lastReviewedAt: now },
      }
      if (correct) {
        updateDoc.$setOnInsert = { userId, term, mistakeCount: 0 }
      } else {
        updateDoc.$inc = { mistakeCount: 1 }
        updateDoc.$setOnInsert = { userId, term }
      }
      const review = await SignReview.findOneAndUpdate({ userId, term }, updateDoc, {
        upsert: true,
        returnDocument: 'after',
        setDefaultsOnInsert: true,
      }).lean()
      return this.normalizeDoc(review)
    }

    let item = this.signReviews.find((r) => String(r.userId) === String(userId) && r.term === term)
    if (!item) {
      item = {
        userId: String(userId),
        term,
        mistakeCount: correct ? 0 : 1,
        leitnerBox: correct ? 2 : 1,
        intervalDays: correct ? 3 : 1,
        nextReviewDate: new Date(now.getTime() + (correct ? 3 * 86400000 : 0)),
        lastReviewedAt: now,
      }
      this.signReviews.push(item)
      return item
    }

    if (correct) {
      item.leitnerBox = Math.min((item.leitnerBox || 1) + 1, 5)
      item.intervalDays = LEITNER_INTERVALS[item.leitnerBox] || 30
      item.nextReviewDate = new Date(now.getTime() + item.intervalDays * 86400000)
    } else {
      item.leitnerBox = 1
      item.intervalDays = 1
      item.nextReviewDate = now
      item.mistakeCount = (item.mistakeCount || 0) + 1
    }
    item.lastReviewedAt = now
    return item
  }

  async getSignReviews(/** @type {any} */ userId) {
    if (this.mode === 'mongodb') {
      const items = await SignReview.find({ userId }).sort({ lastReviewedAt: -1 }).lean()
      return items.map((/** @type {any} */ item) => this.normalizeDoc(item))
    }
    return this.signReviews
      .filter((r) => String(r.userId) === String(userId))
      .sort((a, b) => new Date(b.lastReviewedAt || 0).getTime() - new Date(a.lastReviewedAt || 0).getTime())
  }

  async getReviewsByReviewer(/** @type {any} */ reviewerId) {
    const rid = String(reviewerId)
    if (this.mode === 'mongodb') {
      const items = await Contribution.find({ 'reviews.reviewerId': reviewerId }).lean()
      return items.flatMap((/** @type {any} */ c) =>
        (c.reviews || [])
          .filter((/** @type {any} */ r) => String(r.reviewerId) === rid)
          .map((/** @type {any} */ r) => ({ contributionId: String(c._id), term: c.term, ...r })),
      )
    }
    return this.contributions.flatMap((c) =>
      (c.reviews || [])
        .filter((/** @type {any} */ r) => String(r.reviewerId) === rid)
        .map((/** @type {any} */ r) => ({ contributionId: c.id, term: c.term, ...r })),
    )
  }

  normalizeUser(/** @type {any} */ user) {
    if (!user) return null
    const raw = typeof user.toObject === 'function' ? user.toObject() : user
    return { ...raw, id: String(raw._id || raw.id) }
  }

  normalizeDoc(/** @type {any} */ doc) {
    if (!doc) return null
    const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc
    return { ...raw, id: String(raw._id || raw.id) }
  }

  async createContribution(/** @type {any} */ { term, contributorId, contributorName, contributorRole, consentRecord, landmarks, notes }) {
    if (this.mode === 'mongodb') {
      const doc = await Contribution.create({
        term,
        contributorId,
        contributorName,
        contributorRole,
        consentRecord: {
          granted: consentRecord?.granted ?? true,
          termsVersion: consentRecord?.termsVersion || '1.0',
          capturedAt: consentRecord?.capturedAt || new Date(),
          allowPublicTraining: consentRecord?.allowPublicTraining ?? true,
        },
        landmarks,
        notes,
        status: 'pending',
      })
      return this.normalizeDoc(doc)
    }
    const item = {
      id: crypto.randomUUID(),
      term,
      contributorId: String(contributorId),
      contributorName,
      contributorRole: contributorRole || 'deaf_native_signer',
      consentRecord: { ...consentRecord, capturedAt: new Date() },
      landmarks: landmarks || [],
      notes: notes || '',
      status: 'pending',
      createdAt: new Date(),
      reviewedBy: null,
      reviewedAt: null,
      feedback: '',
      reviews: [],
      approvalsCount: 0,
      requiredApprovals: 2,
    }
    this.contributions.push(item)
    return item
  }

  /**
   * @param {{ status?: string, term?: string, contributorId?: string }} [filters]
   */
  async getContributions({ status, term, contributorId } = {}) {
    if (this.mode === 'mongodb') {
      const query = {}
      if (status) query.status = status
      if (term) query.term = term
      if (contributorId) query.contributorId = contributorId
      const items = await Contribution.find(query).sort({ createdAt: -1 }).lean()
      return items.map((/** @type {any} */ item) => this.normalizeDoc(item))
    }
    return this.contributions
      .filter(
        (item) =>
          (!status || item.status === status) &&
          (!term || item.term === term) &&
          (!contributorId || String(item.contributorId) === String(contributorId)),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async getContributionsByUser(/** @type {any} */ userId) {
    if (this.mode === 'mongodb') {
      const items = await Contribution.find({ contributorId: userId }).sort({ createdAt: -1 }).lean()
      return items.map((/** @type {any} */ item) => this.normalizeDoc(item))
    }
    return this.contributions
      .filter((c) => String(c.contributorId) === String(userId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async reviewContribution(
    /** @type {any} */ id,
    /** @type {any} */ { status, reviewedBy, reviewerName = 'Verified Reviewer', feedback = '' },
  ) {
    const reviewerIdStr = String(reviewedBy)
    const now = new Date()

    if (this.mode === 'mongodb') {
      if (!isMongoId(id)) return null
      const existing = await Contribution.findById(id).lean()
      if (!existing) return null

      if (String(existing.contributorId) === reviewerIdStr) {
        const error = new Error('Contributors cannot review or approve their own submissions.')
        error.statusCode = 400
        throw error
      }

      if (existing.status === 'approved') {
        const error = new Error('Approved contributions cannot be rejected or modified.')
        error.statusCode = 400
        throw error
      }

      if (status === 'rejected') {
        const updated = await Contribution.findOneAndUpdate(
          { _id: id, contributorId: { $ne: reviewedBy }, status: { $ne: 'approved' } },
          {
            $set: { status: 'rejected', reviewedBy, reviewedAt: now, feedback },
            $push: { reviews: { reviewerId: reviewedBy, reviewerName, status: 'rejected', feedback, reviewedAt: now } },
          },
          { new: true },
        ).lean()
        if (!updated) {
          const current = await Contribution.findById(id).lean()
          if (current?.status === 'approved') {
            const error = new Error('Approved contributions cannot be rejected or modified.')
            error.statusCode = 400
            throw error
          }
          return null
        }
        return this.normalizeDoc(updated)
      }

      const updated = await Contribution.findOneAndUpdate(
        {
          _id: id,
          contributorId: { $ne: reviewedBy },
          status: 'pending',
          'reviews.reviewerId': { $ne: reviewedBy },
        },
        [
          {
            $set: {
              reviews: {
                $concatArrays: [
                  { $ifNull: ['$reviews', []] },
                  [{ reviewerId: reviewedBy, reviewerName, status: 'approved', feedback, reviewedAt: now }],
                ],
              },
              reviewedBy,
              reviewedAt: now,
              feedback,
            },
          },
          {
            $set: {
              approvalsCount: {
                $size: {
                  $filter: { input: '$reviews', as: 'r', cond: { $eq: ['$$r.status', 'approved'] } },
                },
              },
            },
          },
          {
            $set: {
              status: { $cond: [{ $gte: ['$approvalsCount', 2] }, 'approved', 'pending'] },
              approvedAt: { $cond: [{ $gte: ['$approvalsCount', 2] }, now, '$approvedAt'] },
            },
          },
        ],
        { new: true },
      ).lean()

      if (!updated) {
        const current = await Contribution.findById(id).lean()
        if (!current) return null
        const alreadyApproved = (current.reviews || []).some(
          (/** @type {any} */ r) => String(r.reviewerId) === reviewerIdStr && r.status === 'approved',
        )
        if (alreadyApproved) {
          const error = new Error(
            'You have already submitted an approval for this contribution. Second review must be from another verified reviewer.',
          )
          error.statusCode = 400
          throw error
        }
        const error = new Error('Contribution is no longer pending review.')
        error.statusCode = 400
        throw error
      }

      return this.normalizeDoc(updated)
    }

    const item = this.contributions.find((c) => c.id === id)
    if (!item) return null
    if (String(item.contributorId) === reviewerIdStr) {
      const error = new Error('Contributors cannot review or approve their own submissions.')
      error.statusCode = 400
      throw error
    }
    if (item.status === 'approved') {
      const error = new Error('Approved contributions cannot be rejected or modified.')
      error.statusCode = 400
      throw error
    }
    if (!item.reviews) item.reviews = []

    if (status === 'rejected') {
      item.status = 'rejected'
      item.reviewedBy = reviewerIdStr
      item.reviewedAt = now
      item.feedback = feedback
      item.reviews.push({ reviewerId: reviewerIdStr, reviewerName, status, feedback, reviewedAt: now })
      return item
    }

    const alreadyApproved = item.reviews.some((/** @type {any} */ r) => String(r.reviewerId) === reviewerIdStr && r.status === 'approved')
    if (alreadyApproved) {
      const error = new Error(
        'You have already submitted an approval for this contribution. Second review must be from another verified reviewer.',
      )
      error.statusCode = 400
      throw error
    }

    item.reviews.push({ reviewerId: reviewerIdStr, reviewerName, status: 'approved', feedback, reviewedAt: now })
    const approvals = item.reviews.filter((/** @type {any} */ r) => r.status === 'approved').length
    item.approvalsCount = approvals
    item.status = approvals >= 2 ? 'approved' : 'pending'
    if (approvals >= 2) item.approvedAt = now
    item.reviewedBy = reviewerIdStr
    item.reviewedAt = now
    item.feedback = feedback
    return item
  }

  async logAuditEvent(/** @type {any} */ event) {
    const payload = { timestamp: new Date(), ...event }
    if (this.mode === 'mongodb') {
      const doc = await AuditLog.create(payload)
      return this.normalizeDoc(doc)
    }
    const entry = { id: crypto.randomUUID(), ...payload }
    this.auditLogs.unshift(entry)
    return entry
  }

  async getAuditLogs(limit = 100) {
    if (this.mode === 'mongodb') {
      const docs = await AuditLog.find({}).sort({ timestamp: -1, createdAt: -1 }).limit(limit).lean()
      return docs.map((/** @type {any} */ doc) => this.normalizeDoc(doc))
    }
    return this.auditLogs.slice(0, limit)
  }

  async createClassroom(/** @type {any} */ { name, teacherId, teacherName, assignedLessons = [] }) {
    const code = `ISL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
    if (this.mode === 'mongodb') {
      const doc = await Classroom.create({ name, teacherId, teacherName, code, assignedLessons, students: [] })
      return this.normalizeDoc(doc)
    }
    const classroom = {
      id: crypto.randomUUID(),
      name,
      teacherId: String(teacherId),
      teacherName,
      code,
      assignedLessons,
      students: [],
      createdAt: new Date(),
    }
    this.classrooms.push(classroom)
    return classroom
  }

  async joinClassroom(/** @type {any} */ { code, studentId }) {
    const normalizedCode = code.trim().toUpperCase()
    if (this.mode === 'mongodb') {
      const classroom = await Classroom.findOne({ code: normalizedCode })
      if (!classroom) return null
      if (!classroom.students.some((/** @type {any} */ id) => String(id) === String(studentId))) {
        classroom.students.push(studentId)
        await classroom.save()
      }
      return this.normalizeDoc(classroom)
    }
    const classroom = this.classrooms.find((c) => c.code === normalizedCode)
    if (!classroom) return null
    if (!classroom.students.includes(String(studentId))) {
      classroom.students.push(String(studentId))
    }
    return classroom
  }

  async getClassroomsForUser(/** @type {any} */ userId) {
    const uid = String(userId)
    if (this.mode === 'mongodb') {
      const items = await Classroom.find({
        $or: [{ teacherId: new mongoose.Types.ObjectId(userId) }, { students: new mongoose.Types.ObjectId(userId) }],
      }).lean()
      return items.map((/** @type {any} */ item) => this.normalizeDoc(item))
    }
    return this.classrooms.filter((c) => c.teacherId === uid || c.students.includes(uid))
  }

  async getClassroomDetails(/** @type {any} */ classroomId, /** @type {any} */ userId) {
    let classroom
    if (this.mode === 'mongodb') {
      classroom = await Classroom.findById(classroomId).lean()
      if (classroom) classroom = this.normalizeDoc(classroom)
    } else {
      classroom = this.classrooms.find((c) => c.id === classroomId)
    }
    if (!classroom) return null
    const isTeacher = String(classroom.teacherId) === String(userId)
    const isStudent = (classroom.students || []).map(String).includes(String(userId))
    if (!isTeacher && !isStudent) return null

    const studentIds = classroom.students || []
    let studentProfiles = []
    if (this.mode === 'mongodb') {
      const users = await User.find({ _id: { $in: studentIds } }).lean()
      studentProfiles = users.map((/** @type {any} */ u) => publicUser(this.normalizeUser(u)))
    } else {
      studentProfiles = this.users.filter((u) => studentIds.includes(String(u.id))).map(publicUser)
    }

    // Strip email from student profiles returned to teachers for learner privacy
    const sanitizedProfiles = studentProfiles.map((/** @type {any} */ { email: _email, ...rest }) => rest)

    return {
      ...classroom,
      isTeacher,
      studentCount: studentIds.length,
      students: isTeacher ? sanitizedProfiles : [],
      ...(isTeacher ? await this.buildClassroomInsights(sanitizedProfiles, classroom.assignedLessons || []) : {}),
    }
  }

  /**
   * @param {string} classroomId
   * @param {string} userId
   * @param {string} [userRole]
   */
  async getClassroomProgressReport(classroomId, userId, userRole = 'learner') {
    const classroom = await this.getClassroomById(classroomId)
    if (!classroom) return { status: 404, report: null }
    const isTeacher = String(classroom.teacherId) === String(userId) || userRole === 'admin'
    if (!isTeacher) return { status: 403, report: null }

    const studentIds = classroom.students || []
    /** @type {Array<{ id: string, name: string, email?: string, streak?: number, xp?: number }>} */
    let studentProfiles = []
    if (this.mode === 'mongodb') {
      const users = await User.find({ _id: { $in: studentIds } }).lean()
      studentProfiles = users.map((/** @type {import('./types.js').UserRecord} */ u) => publicUser(this.normalizeUser(u)))
    } else {
      studentProfiles = this.users.filter((u) => studentIds.includes(String(u.id))).map(publicUser)
    }

    const sanitizedProfiles = studentProfiles.map(({ email: _email, ...rest }) => rest)
    const insights = await this.buildClassroomInsights(sanitizedProfiles, classroom.assignedLessons || [])

    return {
      status: 200,
      report: {
        classroom: {
          id: classroom.id,
          name: classroom.name,
          code: classroom.code,
          teacherName: classroom.teacherName,
          studentCount: studentIds.length,
          assignedLessons: classroom.assignedLessons || [],
        },
        ...insights,
        generatedAt: new Date().toISOString(),
      },
    }
  }

  async getClassroomById(/** @type {any} */ id) {
    if (this.mode === 'mongodb') {
      if (!isMongoId(id)) return null
      const doc = await Classroom.findById(id).lean()
      return this.normalizeDoc(doc)
    }
    return this.classrooms.find((c) => c.id === String(id)) || null
  }

  async buildClassroomInsights(
    /** @type {Array<{ id: string, name: string, streak?: number, xp?: number }>} */ students,
    /** @type {Array<{ slug: string, title: string, dueAt?: Date | string | null }>} */ assignedLessons = [],
  ) {
    const slugToLessonId = new Map(lessons.map((lesson) => [lesson.slug, lesson.id]))
    const missed = new Map()
    /** @type {Map<string, { attempted: Set<string>, completed: Set<string>, scores: number[] }>} */
    const lessonStats = new Map(assignedLessons.map((item) => [item.slug, { attempted: new Set(), completed: new Set(), scores: [] }]))

    const reports = await Promise.all(
      students.map(async (student) => {
        const records = await this.getProgress(student.id)
        const studentMissed = new Map()
        let attempts = 0
        /** @type {Date | null} */
        let lastPracticedAt = null

        records.forEach((/** @type {import('./types.js').ProgressRecord} */ record) => {
          attempts += record.attempts || 0
          if (record.practicedAt) {
            const d = new Date(record.practicedAt)
            if (!lastPracticedAt || d > lastPracticedAt) lastPracticedAt = d
          }
          ;(record.incorrectTerms || []).forEach((term) => {
            missed.set(term, (missed.get(term) || 0) + 1)
            studentMissed.set(term, (studentMissed.get(term) || 0) + 1)
          })
        })

        let assignedLessonsCompleted = 0
        assignedLessons.forEach((assigned) => {
          const lessonId = slugToLessonId.get(assigned.slug) || assigned.slug
          const matching = records.filter((/** @type {import('./types.js').ProgressRecord} */ r) => r.sessionId === lessonId)
          const bucket = lessonStats.get(assigned.slug)
          if (matching.length > 0 && bucket) {
            bucket.attempted.add(student.id)
            const avgForLesson = Math.round(
              matching.reduce((/** @type {number} */ s, /** @type {import('./types.js').ProgressRecord} */ r) => s + (r.score || 0), 0) /
                matching.length,
            )
            bucket.scores.push(avgForLesson)
            if (matching.some((/** @type {import('./types.js').ProgressRecord} */ r) => r.completed)) {
              bucket.completed.add(student.id)
              assignedLessonsCompleted += 1
            }
          }
        })

        const weakSigns = [...studentMissed.entries()]
          .map(([term, count]) => ({ term, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5)
        const completedLevels = records.filter((/** @type {import('./types.js').ProgressRecord} */ record) => record.completed).length
        const averageScore = records.length
          ? Math.round(
              records.reduce(
                (/** @type {number} */ sum, /** @type {import('./types.js').ProgressRecord} */ record) => sum + (record.score || 0),
                0,
              ) / records.length,
            )
          : 0

        return {
          id: student.id,
          name: student.name,
          xp: student.xp || 0,
          streak: student.streak || 0,
          completedLevels,
          attempts,
          averageScore,
          assignedLessonsCompleted,
          lastPracticedAt: lastPracticedAt ? /** @type {Date} */ (lastPracticedAt).toISOString() : null,
          weakSigns,
        }
      }),
    )

    const activeStudents = reports.filter((r) => r.attempts > 0 || r.completedLevels > 0).length
    const totalCompletedLevels = reports.reduce((sum, r) => sum + r.completedLevels, 0)
    const totalXp = reports.reduce((sum, r) => sum + r.xp, 0)
    const scoredReports = reports.filter((r) => r.attempts > 0)
    const averageScore = scoredReports.length
      ? Math.round(scoredReports.reduce((sum, r) => sum + r.averageScore, 0) / scoredReports.length)
      : 0
    const totalAssignmentsPossible = students.length * assignedLessons.length
    const totalAssignmentsDone = reports.reduce((sum, r) => sum + r.assignedLessonsCompleted, 0)
    const assignmentCompletionRate = totalAssignmentsPossible > 0 ? Math.round((totalAssignmentsDone / totalAssignmentsPossible) * 100) : 0

    const lessonBreakdown = assignedLessons.map((assigned) => {
      const bucket = lessonStats.get(assigned.slug)
      const scores = bucket?.scores || []
      return {
        slug: assigned.slug,
        title: assigned.title,
        dueAt: assigned.dueAt || null,
        attemptedStudents: bucket?.attempted.size || 0,
        completedStudents: bucket?.completed.size || 0,
        averageScore: scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0,
      }
    })

    return {
      summary: {
        totalStudents: students.length,
        activeStudents,
        averageScore,
        totalCompletedLevels,
        totalXp,
        assignmentCompletionRate,
      },
      lessonBreakdown,
      studentReports: reports,
      mostMissedSigns: [...missed.entries()]
        .map(([term, count]) => ({ term, count }))
        .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term))
        .slice(0, 10),
    }
  }

  /** @param {string} userId */
  async getReviewReminderSettings(userId) {
    const user = await this.findUserById(userId)
    const prefs = user?.reviewReminders || {}
    return {
      enabled: Boolean(prefs.enabled),
      channel: /** @type {'email' | 'push' | 'both'} */ (prefs.channel || 'email'),
      reminderHour: typeof prefs.reminderHour === 'number' ? prefs.reminderHour : 19,
      pushEndpoint: prefs.pushEndpoint || null,
      lastSentAt: prefs.lastSentAt ? new Date(prefs.lastSentAt).toISOString() : null,
    }
  }

  /**
   * @param {string} userId
   * @param {{ enabled?: boolean, channel?: 'email' | 'push' | 'both', reminderHour?: number, pushEndpoint?: string | null, lastSentAt?: Date | null }} patch
   */
  async updateReviewReminderSettings(userId, patch) {
    const current = await this.getReviewReminderSettings(userId)
    const next = {
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
      channel: patch.channel ?? current.channel,
      reminderHour: patch.reminderHour !== undefined ? patch.reminderHour : current.reminderHour,
      pushEndpoint: patch.pushEndpoint !== undefined ? patch.pushEndpoint : current.pushEndpoint,
      lastSentAt: patch.lastSentAt !== undefined ? patch.lastSentAt : current.lastSentAt ? new Date(current.lastSentAt) : null,
    }
    if (this.mode === 'mongodb') {
      if (!isMongoId(userId)) return next
      await User.findByIdAndUpdate(userId, { $set: { reviewReminders: next } })
    } else {
      const user = this.users.find((u) => String(u.id) === String(userId))
      if (user) user.reviewReminders = next
    }
    return {
      ...next,
      lastSentAt: next.lastSentAt ? new Date(next.lastSentAt).toISOString() : null,
    }
  }

  async getAdaptiveReviewTerms(/** @type {any} */ userId) {
    let persistedReviews = []
    if (this.mode === 'mongodb') {
      persistedReviews = await SignReview.find({ userId }).lean()
    } else {
      persistedReviews = this.signReviews.filter((r) => String(r.userId) === String(userId))
    }

    const persistedMap = new Map(persistedReviews.map((/** @type {any} */ r) => [r.term, r]))
    const progressList = await this.getProgress(userId)
    const mistakeMap = /** @type {Record<string, any>} */ ({})
    for (const record of progressList) {
      const terms = record.incorrectTerms || []
      for (const term of terms) {
        if (!mistakeMap[term]) {
          mistakeMap[term] = { count: 0, lastPracticedAt: record.practicedAt || new Date() }
        }
        mistakeMap[term].count += 1
        if (record.practicedAt && new Date(record.practicedAt) > new Date(mistakeMap[term].lastPracticedAt)) {
          mistakeMap[term].lastPracticedAt = record.practicedAt
        }
      }
      for (const history of record.attemptHistory || []) {
        for (const failed of history.incorrectTerms || []) {
          if (!mistakeMap[failed]) {
            mistakeMap[failed] = { count: 0, lastPracticedAt: history.practicedAt || record.practicedAt || new Date() }
          }
          mistakeMap[failed].count += 1
          if (history.practicedAt && new Date(history.practicedAt) > new Date(mistakeMap[failed].lastPracticedAt)) {
            mistakeMap[failed].lastPracticedAt = history.practicedAt
          }
        }
      }
    }

    return Object.entries(mistakeMap)
      .map(([term, data]) => {
        const persisted = persistedMap.get(term)
        const box = persisted?.leitnerBox || (data.count >= 4 ? 1 : data.count >= 2 ? 2 : 3)
        const intervalDays = persisted?.intervalDays || (box === 1 ? 1 : box === 2 ? 3 : 7)
        const nextReviewDate = persisted?.nextReviewDate
          ? new Date(persisted.nextReviewDate)
          : new Date(new Date(data.lastPracticedAt).getTime() + (box === 1 ? 0 : intervalDays * 86400000))
        return {
          term,
          count: persisted?.mistakeCount || data.count,
          leitnerBox: box,
          intervalDays,
          nextReviewDate: nextReviewDate.toISOString(),
          lastReviewedAt: persisted?.lastReviewedAt || data.lastPracticedAt,
        }
      })
      .sort((a, b) => b.count - a.count)
  }

  async createCurriculum(
    /** @type {any} */ {
      title,
      description = '',
      teacherId,
      teacherName,
      terms = [],
      passThreshold = 80,
      timeLimitSeconds = 60,
      notes = '',
    },
  ) {
    if (this.mode === 'mongodb') {
      const doc = await Curriculum.create({
        title,
        description,
        teacherId,
        teacherName,
        terms,
        passThreshold,
        timeLimitSeconds,
        notes,
      })
      return this.normalizeDoc(doc)
    }
    const item = {
      id: crypto.randomUUID(),
      title,
      description,
      teacherId: String(teacherId),
      teacherName,
      terms,
      passThreshold,
      timeLimitSeconds,
      notes,
      assignedClassroomIds: [],
      createdAt: new Date(),
    }
    this.curricula.push(item)
    return item
  }

  async getCurriculaForTeacher(/** @type {any} */ teacherId) {
    const tid = String(teacherId)
    if (this.mode === 'mongodb') {
      const items = await Curriculum.find({ teacherId: new mongoose.Types.ObjectId(teacherId) })
        .sort({ createdAt: -1 })
        .lean()
      return items.map((/** @type {any} */ item) => this.normalizeDoc(item))
    }
    return this.curricula
      .filter((c) => c.teacherId === tid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async getCurriculumById(/** @type {any} */ id) {
    if (this.mode === 'mongodb') {
      if (!isMongoId(id)) return null
      const doc = await Curriculum.findById(id).lean()
      return this.normalizeDoc(doc)
    }
    return this.curricula.find((c) => c.id === String(id)) || null
  }

  async assignCurriculumToClassroom(/** @type {any} */ curriculumId, /** @type {any} */ classroomId) {
    if (this.mode === 'mongodb') {
      const [curriculum, classroom] = await Promise.all([Curriculum.findById(curriculumId), Classroom.findById(classroomId)])
      if (!curriculum || !classroom) return null
      if (!curriculum.assignedClassroomIds.includes(String(classroomId))) {
        curriculum.assignedClassroomIds.push(String(classroomId))
        await curriculum.save()
      }
      const lessonEntry = {
        slug: `curriculum-${curriculum._id.toString()}`,
        title: curriculum.title,
        dueAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      }
      if (!classroom.assignedLessons.some((/** @type {any} */ l) => l.slug === lessonEntry.slug)) {
        classroom.assignedLessons.push(lessonEntry)
        await classroom.save()
      }
      return { curriculum: this.normalizeDoc(curriculum), classroom: this.normalizeDoc(classroom) }
    }
    const curriculum = this.curricula.find((c) => c.id === String(curriculumId))
    const classroom = this.classrooms.find((c) => c.id === String(classroomId))
    if (!curriculum || !classroom) return null
    if (!curriculum.assignedClassroomIds.includes(String(classroomId))) {
      curriculum.assignedClassroomIds.push(String(classroomId))
    }
    const lessonEntry = {
      slug: `curriculum-${curriculum.id}`,
      title: curriculum.title,
      dueAt: new Date(Date.now() + 14 * 86400000).toISOString(),
    }
    if (!classroom.assignedLessons) classroom.assignedLessons = []
    if (!classroom.assignedLessons.some((/** @type {any} */ l) => l.slug === lessonEntry.slug)) {
      classroom.assignedLessons.push(lessonEntry)
    }
    return { curriculum, classroom }
  }
}

const reviewIntervals = [1, 3, 7, 14, 30, 60]

function addDays(/** @type {any} */ value, /** @type {any} */ days) {
  return new Date(new Date(value).getTime() + days * 86400000)
}

export const publicUser = (/** @type {any} */ user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  streak: user.streak || 0,
  xp: user.xp || 0,
  emailVerified: Boolean(user.emailVerified),
  isVerifiedReviewer: Boolean(user.isVerifiedReviewer || user.role === 'verified_reviewer'),
  role: user.role || 'learner',
})

function toDateKey(/** @type {any} */ value) {
  return new Date(value).toISOString().slice(0, 10)
}

export function calculateStreak(/** @type {any} */ activityDates, now = new Date()) {
  const activeDays = new Set(activityDates)
  const currentDay = Date.parse(`${toDateKey(now)}T00:00:00.000Z`) / 86400000
  let cursor = currentDay
  const keyForDay = (/** @type {any} */ day) => new Date(day * 86400000).toISOString().slice(0, 10)

  if (!activeDays.has(keyForDay(cursor))) cursor -= 1
  let streak = 0
  while (activeDays.has(keyForDay(cursor))) {
    streak += 1
    cursor -= 1
  }
  return streak
}
