import bcrypt from 'bcryptjs'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { DataStore } from './store.js'

const describeMongo = process.env.TEST_MONGODB_URI ? describe : describe.skip

describeMongo('MongoDB data store integration', () => {
  const store = new DataStore()
  /** @type {any} */
  let user

  beforeAll(async () => {
    await store.connect(process.env.TEST_MONGODB_URI)
    const email = `integration-${Date.now()}@ishare.test`
    user = await store.createUser({ name: 'Integration Learner', email, passwordHash: await bcrypt.hash('testing123', 4) })
  })

  afterAll(async () => {
    if (user) await store.deleteUser(user.id)
    await store.disconnect()
  })

  it('persists mastery, attempts, review scheduling, and sessions', async () => {
    const first = await store.saveProgress(user.id, 'greetings', { score: 50, incorrectTerms: ['Hello'] })
    const mastered = await store.saveProgress(user.id, 'greetings', { score: 100, incorrectTerms: [] })
    expect(first.completed).toBe(false)
    expect(mastered).toMatchObject({ completed: true, attempts: 2, score: 100 })
    expect(mastered.nextReviewAt).toBeTruthy()

    await store.createSession(user.id, `hash-${Date.now()}`, new Date(Date.now() + 60000))
    const progress = await store.getProgress(user.id)
    expect(progress).toHaveLength(1)
    expect(progress[0].attemptHistory).toHaveLength(2)
  })

  it('records sign practice on MongoDB without $inc and $setOnInsert conflict on wrong answers', async () => {
    // 1. Wrong answer on a new sign review record (upsert)
    const firstWrong = await store.recordSignPractice(user.id, 'Water', false)
    expect(firstWrong).toMatchObject({
      term: 'Water',
      leitnerBox: 1,
      mistakeCount: 1,
      intervalDays: 1,
    })

    // 2. Second wrong answer on existing record (increment mistakeCount, reset box)
    const secondWrong = await store.recordSignPractice(user.id, 'Water', false)
    expect(secondWrong).toMatchObject({
      term: 'Water',
      leitnerBox: 1,
      mistakeCount: 2,
      intervalDays: 1,
    })

    // 3. Correct answer on existing record (promote box to 2)
    const correctReview = await store.recordSignPractice(user.id, 'Water', true)
    expect(correctReview).toMatchObject({
      term: 'Water',
      leitnerBox: 2,
      mistakeCount: 2,
      intervalDays: 3,
    })
  })

  it('safely demotes admins and guards the last administrator using distributed lock on MongoDB', async () => {
    const admin1 = await store.createUser({
      name: 'Admin One',
      email: `admin1-${Date.now()}@ishare.test`,
      passwordHash: 'hash1',
      role: 'admin',
    })
    const admin2 = await store.createUser({
      name: 'Admin Two',
      email: `admin2-${Date.now()}@ishare.test`,
      passwordHash: 'hash2',
      role: 'admin',
    })

    // Demoting one of two admins succeeds
    const demoted = await store.demoteAdminSafely(admin1.id, 'learner')
    expect(demoted?.role).toBe('learner')

    // Demoting the last remaining admin fails
    await expect(store.demoteAdminSafely(admin2.id, 'learner')).rejects.toThrow('Cannot demote the last remaining administrator.')

    await store.deleteUser(admin1.id)
    await store.deleteUser(admin2.id)
  })
})

describeMongo('MongoDB API integration (practice-update & ADMIN_SECRET)', () => {
  const store = new DataStore()
  /** @type {any} */
  let app
  /** @type {string | undefined} */
  let previousAdminSecret
  /** @type {string[]} */
  const createdUserIds = []

  beforeAll(async () => {
    previousAdminSecret = process.env.ADMIN_SECRET
    await store.connect(process.env.TEST_MONGODB_URI)
    app = createApp({
      store,
      jwtSecret: 'mongo-integration-jwt-secret',
      clientOrigin: 'http://localhost:5173',
      authLimit: 1000,
    })
  })

  afterAll(async () => {
    if (previousAdminSecret === undefined) delete process.env.ADMIN_SECRET
    else process.env.ADMIN_SECRET = previousAdminSecret

    for (const id of createdUserIds) {
      await store.deleteUser(id)
    }
    await store.disconnect()
  })

  it('persists practice sign reviews via POST /api/practice/review-sign on MongoDB', async () => {
    const agent = request.agent(app)
    const reg = await agent.post('/api/auth/register').send({
      name: 'Practice Tester',
      email: `practice-http-${Date.now()}@ishare.test`,
      password: 'testing123',
    })
    expect(reg.status).toBe(201)
    createdUserIds.push(reg.body.user.id)

    const firstWrong = await agent.post('/api/practice/review-sign').send({ term: 'Help', correct: false })
    expect(firstWrong.status).toBe(200)
    expect(firstWrong.body.review).toMatchObject({
      term: 'Help',
      leitnerBox: 1,
      mistakeCount: 1,
      intervalDays: 1,
    })

    const secondWrong = await agent.post('/api/practice/review-sign').send({ term: 'Help', correct: false })
    expect(secondWrong.status).toBe(200)
    expect(secondWrong.body.review).toMatchObject({
      term: 'Help',
      leitnerBox: 1,
      mistakeCount: 2,
      intervalDays: 1,
    })

    const promoted = await agent.post('/api/practice/review-sign').send({ term: 'Help', correct: true })
    expect(promoted.status).toBe(200)
    expect(promoted.body.review).toMatchObject({
      term: 'Help',
      leitnerBox: 2,
      mistakeCount: 2,
      intervalDays: 3,
    })

    const saved = await store.getSignReviews(reg.body.user.id)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ term: 'Help', leitnerBox: 2, mistakeCount: 2 })
  })

  it('enforces ADMIN_SECRET on bootstrap-role and /api/admin/roles against MongoDB', async () => {
    process.env.ADMIN_SECRET = 'mongo-test-admin-secret-32-chars-long'
    const adminAgent = request.agent(app)
    const targetAgent = request.agent(app)

    const adminReg = await adminAgent.post('/api/auth/register').send({
      name: 'Mongo Admin',
      email: `mongo-admin-${Date.now()}@ishare.test`,
      password: 'testing123',
    })
    expect(adminReg.status).toBe(201)
    createdUserIds.push(adminReg.body.user.id)

    const targetReg = await targetAgent.post('/api/auth/register').send({
      name: 'Mongo Target',
      email: `mongo-target-${Date.now()}@ishare.test`,
      password: 'testing123',
    })
    expect(targetReg.status).toBe(201)
    createdUserIds.push(targetReg.body.user.id)

    // Wrong or missing ADMIN_SECRET is rejected on bootstrap-role
    const wrongSecretBoot = await adminAgent
      .post('/api/auth/bootstrap-role')
      .send({ role: 'admin', adminSecret: 'wrong-secret' })
    expect(wrongSecretBoot.status).toBe(403)

    // Valid ADMIN_SECRET bootstraps the first admin in MongoDB
    const validBoot = await adminAgent
      .post('/api/auth/bootstrap-role')
      .send({ role: 'admin', adminSecret: process.env.ADMIN_SECRET })
    expect(validBoot.status).toBe(200)
    expect(validBoot.body.user.role).toBe('admin')

    // Second user cannot bootstrap as admin once one exists in MongoDB
    const secondBoot = await targetAgent
      .post('/api/auth/bootstrap-role')
      .send({ role: 'admin', adminSecret: process.env.ADMIN_SECRET })
    expect(secondBoot.status).toBe(403)

    // Admin session without adminSecret is rejected by /api/admin/roles
    const missingSecretRole = await adminAgent.post('/api/admin/roles').send({
      targetUserId: targetReg.body.user.id,
      role: 'teacher',
    })
    expect(missingSecretRole.status).toBe(400)

    // Admin session with wrong adminSecret is rejected with 403
    const wrongSecretRole = await adminAgent.post('/api/admin/roles').send({
      targetUserId: targetReg.body.user.id,
      role: 'teacher',
      adminSecret: 'wrong-secret',
    })
    expect(wrongSecretRole.status).toBe(403)

    // Non-admin with valid ADMIN_SECRET is rejected with 403
    const nonAdminRole = await targetAgent.post('/api/admin/roles').send({
      targetUserId: targetReg.body.user.id,
      role: 'admin',
      adminSecret: process.env.ADMIN_SECRET,
    })
    expect(nonAdminRole.status).toBe(403)

    // Admin session + valid ADMIN_SECRET updates role and writes audit log to MongoDB
    const promoteTarget = await adminAgent.post('/api/admin/roles').send({
      targetUserId: targetReg.body.user.id,
      role: 'teacher',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'MongoDB integration verification',
    })
    expect(promoteTarget.status).toBe(200)
    expect(promoteTarget.body.user.role).toBe('teacher')
    expect(promoteTarget.body.auditEntry).toMatchObject({
      action: 'role_changed',
      previousRole: 'learner',
      newRole: 'teacher',
    })

    const persistedTarget = await store.findUserById(targetReg.body.user.id)
    expect(persistedTarget?.role).toBe('teacher')

    // Self-demotion is blocked even with valid ADMIN_SECRET
    const selfDemote = await adminAgent.post('/api/admin/roles').send({
      targetUserId: adminReg.body.user.id,
      role: 'learner',
      adminSecret: process.env.ADMIN_SECRET,
    })
    expect(selfDemote.status).toBe(400)
  })
})
