import { createHash } from 'node:crypto'
import { LEVELS_PER_SESSION, parseProgressKey } from './data/levels.js'

export const practiceUnlockCount = 5

/** @param {unknown} value */
export function isMongoId(value) {
  return /^[0-9a-fA-F]{24}$/.test(String(value))
}

/** @param {string} value */
export function normalizeOrigin(value) {
  try {
    return new URL(value).origin
  } catch {
    return ''
  }
}

/** @param {string} token */
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

/** @param {import('express').Request} req */
export function readCookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || '')
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=')
        return index < 0 ? [part, ''] : [part.slice(0, index), decodeURIComponent(part.slice(index + 1))]
      }),
  )
}

/** @param {Date | string | number} value */
export function startOfUtcWeek(value) {
  const date = new Date(value)
  date.setUTCHours(0, 0, 0, 0)
  const daysSinceMonday = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - daysSinceMonday)
  return date
}

/**
 * @param {import('./types.js').SessionProgressItem[]} sessionProgress
 * @param {import('./types.js').LessonRecord[]} curriculum
 */
export function buildRecommendations(sessionProgress, curriculum) {
  const byLesson = new Map(sessionProgress.map((item) => [item.sessionId, item]))
  /** @type {Array<{ lessonId: string, level: number, reason: string, priority: number }>} */
  const recommendations = []

  curriculum.forEach((lesson) => {
    const record = byLesson.get(lesson.id)
    recommendations.push({
      lessonId: lesson.id,
      level: record?.currentLevel || 1,
      reason: record?.completedLevels
        ? `Continue at level ${record.currentLevel} of 100 in this session.`
        : 'Start level 1 of this 100-level session.',
      priority: (record?.completedLevels || 0) + lesson.order / 100,
    })
  })

  return recommendations
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 3)
    .map(({ priority: _priority, ...item }) => item)
}

/** @param {import('./types.js').ProgressRecord} record */
export function decorateProgressRecord(record) {
  const parsed = record.sessionId ? { sessionId: record.sessionId, level: record.level || 1 } : parseProgressKey(record.lessonId)
  return { ...record, sessionId: parsed.sessionId, level: parsed.level }
}

/**
 * @param {import('./types.js').ProgressRecord[]} progress
 * @param {import('./types.js').LessonRecord[]} curriculum
 * @returns {import('./types.js').SessionProgressItem[]}
 */
export function buildSessionProgress(progress, curriculum) {
  return curriculum.map((lesson) => {
    const records = progress.filter((item) => item.sessionId === lesson.id)
    const completedLevels = new Set(records.filter((item) => item.completed).map((item) => item.level))
    let easyCurrentLevel = 1
    while (easyCurrentLevel <= 50 && completedLevels.has(easyCurrentLevel)) easyCurrentLevel += 1
    let hardCurrentLevel = 51
    while (hardCurrentLevel <= LEVELS_PER_SESSION && completedLevels.has(hardCurrentLevel)) hardCurrentLevel += 1
    const easyComplete = easyCurrentLevel > 50
    const hardComplete = hardCurrentLevel > LEVELS_PER_SESSION
    const complete = easyComplete && hardComplete
    const currentLevel = easyComplete ? Math.min(hardCurrentLevel, LEVELS_PER_SESSION) : easyCurrentLevel
    const easyCompletedLevels = [...completedLevels].filter((level) => level <= 50).length
    const hardCompletedLevels = completedLevels.size - easyCompletedLevels
    const attempts = records.reduce((sum, item) => sum + (item.attempts || 0), 0)
    const average = records.length ? Math.round(records.reduce((sum, item) => sum + item.score, 0) / records.length) : 0
    return {
      sessionId: lesson.id,
      completedLevels: completedLevels.size,
      easyCompletedLevels,
      hardCompletedLevels,
      easyCurrentLevel: easyComplete ? 50 : easyCurrentLevel,
      hardCurrentLevel: hardComplete ? LEVELS_PER_SESSION : hardCurrentLevel,
      easyUnlockedLevel: easyComplete ? 50 : easyCurrentLevel,
      hardUnlockedLevel: hardComplete ? LEVELS_PER_SESSION : hardCurrentLevel,
      easyComplete,
      hardComplete,
      currentLevel,
      unlockedLevel: currentLevel,
      complete,
      attempts,
      average,
    }
  })
}

/**
 * @param {import('./types.js').SessionProgressItem[]} sessionProgress
 * @param {import('./types.js').LessonRecord[]} curriculum
 */
export function buildPracticeAccess(sessionProgress, curriculum) {
  const totalCompletedLevels = sessionProgress.reduce((sum, item) => sum + item.completedLevels, 0)
  const unlocked = totalCompletedLevels >= practiceUnlockCount
  const leadingSession = [...sessionProgress].sort((a, b) => b.completedLevels - a.completedLevels)[0]
  const recommendedSession = leadingSession
  const recommendedLesson = curriculum.find((lesson) => lesson.id === recommendedSession?.sessionId) || curriculum[0]
  const completedLevels = Math.min(practiceUnlockCount, totalCompletedLevels)
  return {
    unlocked,
    requiredLevel: practiceUnlockCount,
    completedLevels,
    remainingLevels: Math.max(0, practiceUnlockCount - completedLevels),
    qualifyingSessionId: unlocked ? recommendedSession?.sessionId || null : null,
    recommendedLessonId: recommendedLesson?.id || null,
    recommendedSlug: recommendedLesson?.slug || null,
  }
}
