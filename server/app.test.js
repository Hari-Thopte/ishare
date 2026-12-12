import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { DataStore } from './store.js'

let app
let agent
let store

beforeAll(async () => {
  store = new DataStore()
  await store.connect()
  app = createApp({ store, jwtSecret: 'test-secret', clientOrigin: 'http://localhost:5173', authLimit: 1000 })
  agent = request.agent(app)
})

describe('Ishare API', () => {
  it('reports service health and memory database mode', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ ok: true, database: 'memory' })
    expect(response.headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  })

  it('returns six 100-level sign courses', async () => {
    const response = await request(app).get('/api/lessons')
    expect(response.status).toBe(200)
    expect(response.body.lessons).toHaveLength(6)
    expect(response.body.lessons[0].words).toHaveLength(4)
    expect(response.body.lessons[0].quiz).toHaveLength(4)
    expect(response.body.lessons[0]).toMatchObject({
      challengeLevel: 1,
      levelCount: 100,
      masteryScore: 75,
      challengeStyle: 'Four-part ISL assessment',
      studyItemCount: 4,
    })
    response.body.lessons.forEach((lesson) => {
      const taughtTerms = new Set(lesson.words.map((word) => word.term))
      expect(new Set(lesson.quiz.map((question) => question.promptTerm))).toEqual(taughtTerms)
      lesson.quiz.forEach((question) => {
        expect(taughtTerms.has(question.promptTerm)).toBe(true)
        expect(question.correctAnswerLabel).toBe(question.promptTerm)
        expect(question.options).toHaveLength(4)
      })
    })
  })

  it('builds a harder expert level and exposes all 100 level configurations', async () => {
    const [mapResponse, expertResponse] = await Promise.all([
      request(app).get('/api/lessons/everyday-greetings/levels'),
      request(app).get('/api/lessons/everyday-greetings?level=100'),
    ])

    expect(mapResponse.status).toBe(200)
    expect(mapResponse.body.levels).toHaveLength(100)
    expect(mapResponse.body.levels[0].difficulty).toBeLessThan(mapResponse.body.levels[99].difficulty)
    expect(mapResponse.body.levels[0].timeLimitSeconds).toBeGreaterThan(mapResponse.body.levels[99].timeLimitSeconds)
    expect(mapResponse.body.levels[49]).toMatchObject({ level: 50, contentMode: 'words' })
    expect(mapResponse.body.levels[50]).toMatchObject({ level: 51, contentMode: 'sentences', sentenceLength: 2 })
    expect(expertResponse.body.lesson).toMatchObject({
      challengeLevel: 100,
      masteryScore: 100,
      tier: 'Expert',
      contentMode: 'sentences',
      sentenceLength: 4,
    })
    expect(expertResponse.body.lesson.quiz).toHaveLength(4)
    expect(expertResponse.body.lesson.words.every((sentence) => sentence.signs.length === 4)).toBe(true)
    expertResponse.body.lesson.quiz.forEach((question) => expect(question.options).toHaveLength(4))
  })

  it('tracks attempts, personal best, and sticky mastery', async () => {
    const login = await agent.post('/api/auth/login').send({ email: 'demo@ishare.app', password: 'demo1234' })
    expect(login.status).toBe(200)
    expect(login.body.token).toBeUndefined()
    expect(login.headers['set-cookie'].join(';')).toContain('HttpOnly')

    const firstAttempt = await agent.put('/api/progress/needs').send({ completed: true, score: 50, incorrectTerms: ['Help', 'Please'] })
    expect(firstAttempt.status).toBe(200)
    expect(firstAttempt.body.progress).toMatchObject({
      lessonId: 'needs:level:1',
      sessionId: 'needs',
      level: 1,
      completed: false,
      score: 50,
      lastScore: 50,
      attempts: 1,
    })

    // A passing score alone must not mark every lesson term as correctly practiced.
    const passingWithoutTerms = await agent.put('/api/progress/people').send({ score: 100 })
    expect(passingWithoutTerms.status).toBe(200)
    expect((await store.getSignReviews('demo-user')).some((review) => review.term === 'Mother')).toBe(false)

    const untestedCorrectTerm = await agent.put('/api/progress/people').send({
      score: 100,
      testedTerms: ['Father'],
      correctTerms: ['Mother'],
    })
    expect(untestedCorrectTerm.status).toBe(400)

    const mastered = await agent.put('/api/progress/needs').send({ score: 100 })
    expect(mastered.body.progress).toMatchObject({ completed: true, score: 100, lastScore: 100, attempts: 2 })

    const laterAttempt = await agent.put('/api/progress/needs').send({ score: 25 })
    expect(laterAttempt.body.progress).toMatchObject({ completed: true, score: 100, lastScore: 25, attempts: 3 })

    const locked = await agent.put('/api/progress/needs').send({ level: 3, score: 100 })
    expect(locked.status).toBe(403)
    expect(locked.body.message).toContain('Master level 2')

    const levelTwo = await agent.put('/api/progress/needs').send({ level: 2, score: 100 })
    expect(levelTwo.status).toBe(200)
    expect(levelTwo.body.progress).toMatchObject({ lessonId: 'needs:level:2', sessionId: 'needs', level: 2, completed: true })

    const progress = await agent.get('/api/progress')
    expect(progress.status).toBe(200)
    expect(progress.body.summary).toMatchObject({ completed: 4, total: 600, attempts: 6, masteryScore: 75 })
    expect(progress.body.summary.streak).toBeGreaterThanOrEqual(1)
    expect(progress.body.summary.recommendations).toBeInstanceOf(Array)
    expect(progress.body.sessionProgress.find((item) => item.sessionId === 'needs')).toMatchObject({ completedLevels: 2, currentLevel: 3 })
    expect(progress.body.progress.find((item) => item.lessonId === 'needs:level:1').attemptHistory).toHaveLength(3)

    const lockedPractice = await agent.get('/api/practice/access')
    expect(lockedPractice.body).toMatchObject({ unlocked: false, requiredLevel: 5, completedLevels: 4, remainingLevels: 1 })
    const blockedPracticeEvent = await agent
      .post('/api/events')
      .send({ name: 'practice_started', path: '/app/practice', properties: {}, consent: true })
    expect(blockedPracticeEvent.status).toBe(403)

    for (const level of [3, 4, 5]) {
      const completedLevel = await agent.put('/api/progress/needs').send({ level, score: 100 })
      expect(completedLevel.status).toBe(200)
      expect(completedLevel.body.progress).toMatchObject({ sessionId: 'needs', level, completed: true })
    }

    const unlockedPractice = await agent.get('/api/practice/access')
    expect(unlockedPractice.body).toMatchObject({ unlocked: true, requiredLevel: 5, completedLevels: 5, remainingLevels: 0 })
    const acceptedPracticeEvent = await agent
      .post('/api/events')
      .send({ name: 'practice_started', path: '/app/practice', properties: {}, consent: true })
    expect(acceptedPracticeEvent.status).toBe(202)

    const hardEntry = await agent.put('/api/progress/needs').send({ level: 51, score: 100 })
    expect(hardEntry.status).toBe(200)
    expect(hardEntry.body.progress).toMatchObject({ sessionId: 'needs', level: 51, completed: true })

    const lockedHardLevel = await agent.put('/api/progress/needs').send({ level: 53, score: 100 })
    expect(lockedHardLevel.status).toBe(403)
    expect(lockedHardLevel.body.message).toContain('Master level 52')

    const hardLevelTwo = await agent.put('/api/progress/needs').send({ level: 52, score: 100 })
    expect(hardLevelTwo.status).toBe(200)
    const hardProgress = await agent.get('/api/progress')
    expect(hardProgress.body.sessionProgress.find((item) => item.sessionId === 'needs')).toMatchObject({
      easyCompletedLevels: 5,
      hardCompletedLevels: 2,
      easyCurrentLevel: 6,
      hardCurrentLevel: 53,
      hardUnlockedLevel: 53,
    })
  })

  it('unlocks Practice after any five completed Hard levels across different sessions', async () => {
    const hardLearner = request.agent(app)
    const registered = await hardLearner
      .post('/api/auth/register')
      .send({ name: 'Hard Practice Learner', email: 'hard-practice@example.com', password: 'hardpass123' })
    expect(registered.status).toBe(201)

    for (const lessonId of ['greetings', 'needs', 'people', 'numbers']) {
      const completed = await hardLearner.put(`/api/progress/${lessonId}`).send({ level: 51, score: 100 })
      expect(completed.status).toBe(200)
    }

    const locked = await hardLearner.get('/api/practice/access')
    expect(locked.body).toMatchObject({ unlocked: false, completedLevels: 4, remainingLevels: 1 })

    const fifth = await hardLearner.put('/api/progress/health').send({ level: 51, score: 100 })
    expect(fifth.status).toBe(200)
    const unlocked = await hardLearner.get('/api/practice/access')
    expect(unlocked.body).toMatchObject({ unlocked: true, requiredLevel: 5, completedLevels: 5, remainingLevels: 0 })
  })

  it('rotates refresh sessions and exports account data without secrets', async () => {
    const refreshed = await agent.post('/api/auth/refresh')
    expect(refreshed.status).toBe(200)
    expect(refreshed.headers['set-cookie'].join(';')).toContain('ishare_refresh=')

    const exported = await agent.get('/api/account/export')
    expect(exported.status).toBe(200)
    expect(exported.body.profile.email).toBe('demo@ishare.app')
    expect(JSON.stringify(exported.body)).not.toContain('passwordHash')
  })

  it('rejects cross-origin mutations', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://attacker.example')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ email: 'demo@ishare.app', password: 'demo123' })
    expect(response.status).toBe(403)
  })

  it('accepts mutations from the same origin that served the built app', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Host', 'localhost:5050')
      .set('Origin', 'http://localhost:5050')
      .send({ email: 'demo@ishare.app', password: 'demo1234' })

    expect(response.status).toBe(200)
  })

  it('accepts same-origin browser requests forwarded from a development preview port', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Host', 'localhost:5050')
      .set('Origin', 'http://localhost:5174')
      .set('Sec-Fetch-Site', 'same-origin')
      .send({ email: 'demo@ishare.app', password: 'demo1234' })

    expect(response.status).toBe(200)
  })

  it('supports verification, password recovery, consented events, and account deletion', async () => {
    const account = request.agent(app)
    const email = `learner-${Date.now()}@ishare.test`
    const registered = await account.post('/api/auth/register').send({ name: 'Privacy Learner', email, password: 'initial123' })
    expect(registered.status).toBe(201)
    expect(registered.body.user.emailVerified).toBe(false)
    expect(registered.body.developmentVerificationToken).toBeTruthy()

    const verified = await account.post('/api/auth/verify-email').send({ token: registered.body.developmentVerificationToken })
    expect(verified.body.user.emailVerified).toBe(true)

    const event = await account.post('/api/events').send({ name: 'page_view', path: '/app', properties: {}, consent: true })
    expect(event.status).toBe(202)
    const exported = await account.get('/api/account/export')
    expect(exported.body.analyticsEvents).toHaveLength(1)
    expect(Array.isArray(exported.body.contributions)).toBe(true)
    expect(Array.isArray(exported.body.classrooms)).toBe(true)

    const resetRequest = await account.post('/api/auth/request-password-reset').send({ email })
    expect(resetRequest.body.developmentToken).toBeTruthy()
    const reset = await account.post('/api/auth/reset-password').send({ token: resetRequest.body.developmentToken, password: 'updated123' })
    expect(reset.status).toBe(200)
    const login = await account.post('/api/auth/login').send({ email, password: 'updated123' })
    expect(login.status).toBe(200)

    const deleted = await account.delete('/api/account').send({ password: 'updated123' })
    expect(deleted.status).toBe(204)
    expect((await account.get('/api/auth/me')).status).toBe(401)
  })

  it('rejects protected requests without a token', async () => {
    const response = await request(app).get('/api/progress')
    expect(response.status).toBe(401)
  })

  it('supports sign contributions, educator reviews, classrooms, and adaptive reviews', async () => {
    const teacher = request.agent(app)
    const teacherEmail = `teacher-${Date.now()}@ishare.test`
    await teacher.post('/api/auth/register').send({ name: 'ISL Educator', email: teacherEmail, password: 'teacherPass123' })

    const student = request.agent(app)
    const studentEmail = `student-${Date.now()}@ishare.test`
    await student.post('/api/auth/register').send({ name: 'ISL Student', email: studentEmail, password: 'studentPass123' })

    // Unauthenticated GET /api/contributions check
    const unauthedContrib = await request(app).get('/api/contributions')
    expect(unauthedContrib.status).toBe(401)

    // 1. Contribution flow (submitted by student, reviewed by two independent reviewers)
    const sampleLandmarks = Array.from({ length: 15 }, (_, i) => ({ frame: i, hands: [] }))
    // Empty {} landmark validation rejection
    const emptyLandmarkRes = await student.post('/api/contributions').send({
      term: 'Hello',
      contributorRole: 'deaf_native_signer',
      consent: true,
      allowPublicTraining: true,
      landmarks: [{}],
      notes: 'Invalid empty landmark',
    })
    expect(emptyLandmarkRes.status).toBe(400)

    // Valid contribution submission
    const contribRes = await student.post('/api/contributions').send({
      term: 'Namaste',
      contributorRole: 'community_member',
      consent: true,
      allowPublicTraining: true,
      landmarks: sampleLandmarks,
      notes: 'Recorded by learner',
    })
    expect(contribRes.status).toBe(201)
    expect(contribRes.body.contribution.status).toBe('pending')

    const ownContribRes = await teacher.post('/api/contributions').send({
      term: 'Thank you',
      contributorRole: 'certified_educator',
      consent: true,
      allowPublicTraining: true,
      landmarks: sampleLandmarks,
      notes: 'Recorded with AIFD certified educator',
    })
    expect(ownContribRes.status).toBe(201)

    const contribList = await teacher.get('/api/contributions?status=pending')
    expect(contribList.status).toBe(200)
    expect(contribList.body.contributions.length).toBeGreaterThanOrEqual(1)

    // Verified reviewer check: unverified teacher account cannot review
    const unverifiedReviewRes = await teacher.patch(`/api/contributions/${contribRes.body.contribution.id}/review`).send({
      status: 'approved',
      feedback: 'Accurate handshape and wrist movement verified',
    })
    expect(unverifiedReviewRes.status).toBe(403)
    expect(unverifiedReviewRes.body.message).toMatch(/only verified reviewers/i)

    // Grant verified reviewer status and verify self-approval is blocked
    const teacherUser = await store.findUserByEmail(teacherEmail)
    await store.setVerifiedReviewer(teacherUser.id, true)

    const selfReviewRes = await teacher.patch(`/api/contributions/${ownContribRes.body.contribution.id}/review`).send({
      status: 'approved',
      feedback: 'Self approval attempt',
    })
    expect(selfReviewRes.status).toBe(400)
    expect(selfReviewRes.body.message).toMatch(/own submissions/i)

    // ?mine=true returns only the reviewer's own contributions
    const mineOnly = await teacher.get('/api/contributions?mine=true')
    expect(mineOnly.status).toBe(200)
    expect(mineOnly.body.contributions.every((c) => c.contributorId === teacherUser.id)).toBe(true)

    // First reviewer approval (1 of 2 required) on student's contribution
    const reviewRes = await teacher.patch(`/api/contributions/${contribRes.body.contribution.id}/review`).send({
      status: 'approved',
      feedback: 'Accurate handshape and wrist movement verified',
    })
    expect(reviewRes.status).toBe(200)
    expect(reviewRes.body.contribution.approvalsCount).toBe(1)
    expect(reviewRes.body.contribution.status).toBe('pending')

    // Same reviewer cannot approve twice
    const duplicateReview = await teacher.patch(`/api/contributions/${contribRes.body.contribution.id}/review`).send({
      status: 'approved',
      feedback: 'Duplicate attempt',
    })
    expect(duplicateReview.status).toBe(400)

    // Second reviewer registers and completes 2nd approval step
    const reviewer2 = request.agent(app)
    await reviewer2.post('/api/auth/register').send({ name: 'Deaf Native Signer', email: 'reviewer2@ishare.test', password: 'password123' })
    const rev2User = await store.findUserByEmail('reviewer2@ishare.test')
    await store.setVerifiedReviewer(rev2User.id, true)

    const secondReviewRes = await reviewer2.patch(`/api/contributions/${contribRes.body.contribution.id}/review`).send({
      status: 'approved',
      feedback: 'Second independent educator review confirmed',
    })
    expect(secondReviewRes.status).toBe(200)
    expect(secondReviewRes.body.contribution.approvalsCount).toBe(2)
    expect(secondReviewRes.body.contribution.status).toBe('approved')

    // Cannot reject or modify an already approved contribution
    const rejectApproved = await reviewer2.patch(`/api/contributions/${contribRes.body.contribution.id}/review`).send({
      status: 'rejected',
      feedback: 'Cannot reject after approval',
    })
    expect(rejectApproved.status).toBe(400)
    expect(rejectApproved.body.message).toMatch(/approved contributions cannot be rejected/i)

    // Student cannot create classrooms (must be teacher or verified reviewer)
    const studentCreateRes = await student.post('/api/classrooms').send({
      name: 'Unauthorized Student Class',
      assignedLessons: [],
    })
    expect(studentCreateRes.status).toBe(403)

    // Role bootstrap via API requires ADMIN_SECRET
    process.env.ADMIN_SECRET = 'test-admin-secret-32-chars-long-12345'
    const unauthedBootstrap = await student.post('/api/auth/bootstrap-role').send({ role: 'teacher' })
    expect(unauthedBootstrap.status).toBe(400)

    // Attempting to self-promote to teacher via bootstrap is rejected (403)
    const bootstrapRes = await student.post('/api/auth/bootstrap-role').send({
      role: 'teacher',
      adminSecret: 'test-admin-secret-32-chars-long-12345',
    })
    expect(bootstrapRes.status).toBe(403)
    expect(bootstrapRes.body.message).toMatch(/only permitted for initial administrator/i)

    // Set teacher role directly in store (as appointed by administrator)
    await store.setUserRole(teacherUser.id, 'teacher')

    // 2. Classroom flow & dueAt validation test
    const invalidDueRes = await teacher.post('/api/classrooms').send({
      name: 'Delhi Deaf School - Invalid Date',
      assignedLessons: [{ slug: 'everyday-greetings', title: 'Everyday Greetings', dueAt: 'not-a-valid-timestamp' }],
    })
    expect(invalidDueRes.status).toBe(400)

    // Malformed ID check returns 404 instead of 500
    const malformedLookup = await teacher.get('/api/classrooms/nonexistent-or-invalid-id')
    expect(malformedLookup.status).toBe(404)

    const classRes = await teacher.post('/api/classrooms').send({
      name: 'Delhi Deaf School - Grade 5',
      assignedLessons: [{ slug: 'everyday-greetings', title: 'Everyday Greetings', dueAt: '2026-12-31T23:59:59.000Z' }],
    })
    expect(classRes.status).toBe(201)
    const classCode = classRes.body.classroom.code
    expect(classCode).toMatch(/^ISL-/)

    const joinRes = await student.post('/api/classrooms/join').send({ code: classCode })
    expect(joinRes.status).toBe(200)

    const teacherClassDetails = await teacher.get(`/api/classrooms/${classRes.body.classroom.id}`)
    expect(teacherClassDetails.status).toBe(200)
    expect(teacherClassDetails.body.classroom.studentCount).toBe(1)
    expect(teacherClassDetails.body.classroom.students[0].name).toBe('ISL Student')

    const teacherReport = await teacher.get(`/api/classrooms/${classRes.body.classroom.id}/report`)
    expect(teacherReport.status).toBe(200)
    expect(teacherReport.body.report.summary.totalStudents).toBe(1)
    expect(Array.isArray(teacherReport.body.report.lessonBreakdown)).toBe(true)
    expect(teacherReport.body.report.studentReports[0].name).toBe('ISL Student')

    const studentReportDenied = await student.get(`/api/classrooms/${classRes.body.classroom.id}/report`)
    expect(studentReportDenied.status).toBe(403)

    // 3. Adaptive review
    const adaptiveRes = await student.get('/api/practice/adaptive-review')
    expect(adaptiveRes.status).toBe(200)
    expect(Array.isArray(adaptiveRes.body.terms)).toBe(true)

    // 4. Streak reminders push subscription
    const pushRes = await student.post('/api/auth/push-subscription').send({
      endpoint: 'https://push.example.com/sub/123',
      reminderHour: 19,
    })
    expect(pushRes.status).toBe(202)

    // 5. Offline downloadable packs
    const offlinePacksRes = await request(app).get('/api/lessons/offline-packs')
    expect(offlinePacksRes.status).toBe(200)
    expect(offlinePacksRes.body.packs.length).toBeGreaterThan(0)
    expect(offlinePacksRes.body.packs[0]).toMatchObject({
      title: expect.any(String),
      id: expect.any(String),
      terms: expect.any(Array),
      signCount: expect.any(Number),
    })

    // 6. Custom teacher curriculum builder & classroom assignment
    // Non-teacher learner cannot create custom curriculum
    const learner = request.agent(app)
    const learnerEmail = `learner-${Date.now()}@ishare.test`
    await learner.post('/api/auth/register').send({ name: 'Learner User', email: learnerEmail, password: 'learnerPass123' })

    const learnerCurriculumRes = await learner.post('/api/classrooms/curricula').send({
      title: 'Grade 5 Specialized Signs',
      terms: ['Hello', 'Thank you'],
    })
    expect(learnerCurriculumRes.status).toBe(403)

    // Unauthenticated curriculum assignment is rejected
    const unauthedAssign = await request(app).post('/api/classrooms/curricula/fake-id/assign').send({ classroomId: 'fake-class-id' })
    expect(unauthedAssign.status).toBe(401)

    // Non-teacher learner cannot assign curriculum
    const learnerAssign = await learner.post('/api/classrooms/curricula/fake-id/assign').send({ classroomId: 'fake-class-id' })
    expect(learnerAssign.status).toBe(403)

    // Teacher creates custom curriculum
    const createCurriculumRes = await teacher.post('/api/classrooms/curricula').send({
      title: 'Grade 5 Specialized Signs',
      description: 'Core daily greetings for grade 5 students.',
      terms: ['Hello', 'Good morning', 'Thank you'],
      passThreshold: 85,
      timeLimitSeconds: 45,
    })
    expect(createCurriculumRes.status).toBe(201)
    expect(createCurriculumRes.body.curriculum).toMatchObject({
      title: 'Grade 5 Specialized Signs',
      terms: ['Hello', 'Good morning', 'Thank you'],
      passThreshold: 85,
      timeLimitSeconds: 45,
    })

    const curriculumId = createCurriculumRes.body.curriculum.id

    // Teacher retrieves curricula list
    const teacherCurriculaRes = await teacher.get('/api/classrooms/curricula')
    expect(teacherCurriculaRes.status).toBe(200)
    expect(teacherCurriculaRes.body.curricula.some((c) => c.id === curriculumId)).toBe(true)

    // Second teacher creates their own classroom and curriculum
    const teacher2 = request.agent(app)
    const teacher2Email = `teacher2-${Date.now()}@ishare.test`
    await teacher2.post('/api/auth/register').send({ name: 'Teacher Two', email: teacher2Email, password: 'teacher2Pass123' })
    const teacher2User = await store.findUserByEmail(teacher2Email)
    await store.setUserRole(teacher2User.id, 'teacher')

    const teacher2Class = await teacher2.post('/api/classrooms').send({
      name: 'Teacher 2 Class',
      assignedLessons: [],
    })
    const teacher2ClassId = teacher2Class.body.classroom.id

    // Teacher 2 cannot assign Teacher 1's curriculum (403)
    const crossCurriculumAssign = await teacher2
      .post(`/api/classrooms/curricula/${curriculumId}/assign`)
      .send({ classroomId: teacher2ClassId })
    expect(crossCurriculumAssign.status).toBe(403)

    // Teacher 1 cannot assign to Teacher 2's classroom (403)
    const crossClassroomAssign = await teacher
      .post(`/api/classrooms/curricula/${curriculumId}/assign`)
      .send({ classroomId: teacher2ClassId })
    expect(crossClassroomAssign.status).toBe(403)

    // Assigning to non-existent curriculum returns 404
    const nonExistentCurriculumAssign = await teacher
      .post('/api/classrooms/curricula/nonexistent-id/assign')
      .send({ classroomId: classRes.body.classroom.id })
    expect(nonExistentCurriculumAssign.status).toBe(404)

    // Teacher assigns own curriculum to own created classroom -> 200 with sanitized response
    const assignRes = await teacher
      .post(`/api/classrooms/curricula/${curriculumId}/assign`)
      .send({ classroomId: classRes.body.classroom.id })
    expect(assignRes.status).toBe(200)
    expect(assignRes.body.classroom.assignedLessons.some((l) => l.slug.includes(curriculumId))).toBe(true)
    expect(assignRes.body.curriculum).toBeUndefined()
  })

  it('enforces admin gates, reviewer demotion, audit logs, and spaced repetition', async () => {
    process.env.ADMIN_SECRET = 'test-admin-secret-32-chars-long-12345'

    const admin = request.agent(app)
    const adminEmail = `admin-${Date.now()}@ishare.test`
    await admin.post('/api/auth/register').send({ name: 'Platform Admin', email: adminEmail, password: 'adminPass123' })

    const target = request.agent(app)
    const targetEmail = `target-${Date.now()}@ishare.test`
    const targetReg = await target.post('/api/auth/register').send({ name: 'Target User', email: targetEmail, password: 'targetPass123' })
    const targetUserId = targetReg.body.user.id

    // Non-admin cannot access GET or POST /api/admin/roles even with ADMIN_SECRET
    const nonAdminGet = await target.get('/api/admin/roles')
    expect(nonAdminGet.status).toBe(403)

    const nonAdminPost = await target.post('/api/admin/roles').send({
      targetUserId,
      role: 'verified_reviewer',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Unauthorized self promotion',
    })
    expect(nonAdminPost.status).toBe(403)

    // Bootstrap admin role
    const adminBoot = await admin.post('/api/auth/bootstrap-role').send({
      role: 'admin',
      adminSecret: process.env.ADMIN_SECRET,
    })
    expect(adminBoot.status).toBe(200)
    expect(adminBoot.body.user.role).toBe('admin')

    // Cannot bootstrap another admin when an admin already exists
    const secondAdminBoot = await target.post('/api/auth/bootstrap-role').send({
      role: 'admin',
      adminSecret: process.env.ADMIN_SECRET,
    })
    expect(secondAdminBoot.status).toBe(403)
    expect(secondAdminBoot.body.message).toMatch(/administrator.*already exists/i)

    // Admin self-demotion via bootstrap-role is blocked
    const selfDemoteBoot = await admin.post('/api/auth/bootstrap-role').send({
      role: 'learner',
      adminSecret: process.env.ADMIN_SECRET,
    })
    expect(selfDemoteBoot.status).toBe(400)
    expect(selfDemoteBoot.body.message).toMatch(/cannot demote their own account/i)

    // Admin self-demotion via /api/admin/roles is blocked
    const adminUser = await store.findUserByEmail(adminEmail)
    const selfDemoteAdminRoute = await admin.post('/api/admin/roles').send({
      targetUserId: adminUser.id,
      role: 'learner',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Self demotion attempt',
    })
    expect(selfDemoteAdminRoute.status).toBe(400)
    expect(selfDemoteAdminRoute.body.message).toMatch(/cannot demote their own account/i)

    // Promoting a second user to admin
    const promoteAdminRes = await admin.post('/api/admin/roles').send({
      targetUserId,
      role: 'admin',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Second admin promotion',
    })
    expect(promoteAdminRes.status).toBe(200)
    expect(promoteAdminRes.body.user.role).toBe('admin')

    // Now demoting one of the two admins succeeds
    const demoteSecondAdmin = await admin.post('/api/admin/roles').send({
      targetUserId,
      role: 'learner',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Demoting second admin back to learner',
    })
    expect(demoteSecondAdmin.status).toBe(200)
    expect(demoteSecondAdmin.body.user.role).toBe('learner')

    // Now target is learner again; last admin cannot be demoted (self-demotion is already blocked, and if adminCount <= 1, demotion fails)
    const adminCount = await store.countAdmins()
    expect(adminCount).toBe(1)

    // Admin can list users and audit logs
    const listRes = await admin.get('/api/admin/roles')
    expect(listRes.status).toBe(200)
    expect(Array.isArray(listRes.body.users)).toBe(true)
    expect(Array.isArray(listRes.body.auditLogs)).toBe(true)

    // Promote target to verified_reviewer
    const promoteRes = await admin.post('/api/admin/roles').send({
      targetUserId,
      role: 'verified_reviewer',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Certified ISL reviewer',
    })
    expect(promoteRes.status).toBe(200)
    expect(promoteRes.body.user.role).toBe('verified_reviewer')
    expect(promoteRes.body.user.isVerifiedReviewer).toBe(true)

    // Demote target back to learner and confirm isVerifiedReviewer is cleared
    const demoteRes = await admin.post('/api/admin/roles').send({
      targetUserId,
      role: 'learner',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Review term ended',
    })
    expect(demoteRes.status).toBe(200)
    expect(demoteRes.body.user.role).toBe('learner')
    expect(demoteRes.body.user.isVerifiedReviewer).toBe(false)

    // Audit log recorded transitions
    const logsRes = await admin.get('/api/admin/roles')
    expect(logsRes.body.auditLogs.length).toBeGreaterThanOrEqual(2)

    // An administrator session alone cannot change roles; ADMIN_SECRET is required too.
    const sessionOnlyPromote = await admin.post('/api/admin/roles').send({
      targetUserId,
      role: 'verified_reviewer',
      reason: 'Promoting relying solely on session',
    })
    expect(sessionOnlyPromote.status).toBe(400)

    const secretProtectedPromote = await admin.post('/api/admin/roles').send({
      targetUserId,
      role: 'verified_reviewer',
      adminSecret: process.env.ADMIN_SECRET,
      reason: 'Promoting with session and secret',
    })
    expect(secretProtectedPromote.status).toBe(200)
    expect(secretProtectedPromote.body.user.role).toBe('verified_reviewer')

    // Spaced repetition tracks missed signs as dueToday
    await target.put('/api/progress/greetings').send({
      score: 60,
      incorrectTerms: ['Hello'],
      level: 1,
    })
    const adaptive = await target.get('/api/practice/adaptive-review')
    expect(adaptive.status).toBe(200)
    expect(adaptive.body.terms.length).toBeGreaterThanOrEqual(1)
    expect(adaptive.body.terms[0].dueForReview).toBe(true)
    expect(adaptive.body.terms[0].leitnerBox).toBe(1)
    expect(adaptive.body.spacedSchedule.dueToday).toBeGreaterThanOrEqual(1)

    // Practicing and reviewing the sign correctly promotes the Leitner box from Box 1 to Box 2
    const reviewSignRes = await target.post('/api/practice/review-sign').send({
      term: 'Hello',
      correct: true,
    })
    expect(reviewSignRes.status).toBe(200)
    expect(reviewSignRes.body.review.leitnerBox).toBe(2)
    expect(reviewSignRes.body.review.intervalDays).toBe(3)

    // After promotion, it is scheduled for 3 days later, so it is no longer due today
    const promotedAdaptive = await target.get('/api/practice/adaptive-review')
    expect(promotedAdaptive.body.terms[0].leitnerBox).toBe(2)
    expect(promotedAdaptive.body.terms[0].intervalDays).toBe(3)
    expect(promotedAdaptive.body.terms[0].dueForReview).toBe(false)

    // Spaced-repetition review reminders: configure and trigger push/email reminder when a sign is due
    await target.put('/api/progress/needs').send({
      score: 50,
      incorrectTerms: ['Water'],
      level: 1,
    })
    const reminderPut = await target.put('/api/practice/review-reminders').send({
      enabled: true,
      channel: 'both',
      reminderHour: 20,
    })
    expect(reminderPut.status).toBe(200)
    expect(reminderPut.body.enabled).toBe(true)
    expect(reminderPut.body.channel).toBe('both')

    const reminderGet = await target.get('/api/practice/review-reminders')
    expect(reminderGet.status).toBe(200)
    expect(reminderGet.body.dueCount).toBeGreaterThanOrEqual(1)
    expect(reminderGet.body.dueTerms).toContain('Water')

    const reminderSend = await target.post('/api/practice/review-reminders/send').send({ channel: 'push' })
    expect(reminderSend.status).toBe(200)
    expect(reminderSend.body.sent).toBe(true)
    expect(reminderSend.body.notification.title).toMatch(/spaced-repetition/i)
    expect(reminderSend.body.dueTerms).toContain('Water')
  })

  it('rejects bootstrap-role once the bootstrap window has expired', async () => {
    const expiredStore = new DataStore()
    await expiredStore.connect()
    const expiredApp = createApp({
      store: expiredStore,
      jwtSecret: 'test-jwt-secret-that-is-sufficiently-long',
      bootstrapExpiresAt: new Date(Date.now() - 60_000),
    })
    const agent = request.agent(expiredApp)
    await agent.post('/api/auth/register').send({
      name: 'Late Secret Holder',
      email: 'late-holder@example.com',
      password: 'Password123',
    })

    process.env.ADMIN_SECRET = 'test-admin-secret-32-chars-long-12345'
    const res = await agent.post('/api/auth/bootstrap-role').send({
      role: 'admin',
      adminSecret: process.env.ADMIN_SECRET,
    })
    expect(res.status).toBe(403)
    expect(res.body.message).toMatch(/expired/i)
    const user = await expiredStore.findUserByEmail('late-holder@example.com')
    expect(user?.role).toBe('learner')
  })
})
