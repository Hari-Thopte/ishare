import { buildAssessmentQuestions } from './assessments.js'

export const LEVELS_PER_SESSION = 100

const tiers = [
  {
    max: 20,
    name: 'Beginner',
    description: 'Basic everyday vocabulary, simple handshapes, and clear one-sign recognition.',
  },
  {
    max: 40,
    name: 'Elementary',
    description: 'Broader vocabulary, signing locations, orientations, and simple two-handed contrasts.',
  },
  {
    max: 60,
    name: 'Intermediate',
    description: 'Movement-based distinctions and the first short category sentence sequences.',
  },
  {
    max: 80,
    name: 'Advanced',
    description: 'Longer sequences, coordinated signs, sign order, and context-dependent application.',
  },
  {
    max: 100,
    name: 'Expert',
    description: 'Four-sign sequences and fine movement, position, orientation, and recall differences.',
  },
]

/** @param {number | string} value */
export function normalizeLevel(value) {
  return Math.max(1, Math.min(LEVELS_PER_SESSION, Math.trunc(Number(value) || 1)))
}

/**
 * @param {number | string} value
 * @returns {import('../types.js').LevelConfig}
 */
export function getLevelConfig(value) {
  const level = normalizeLevel(value)
  const tier = tiers.find((item) => level <= item.max) || tiers[tiers.length - 1]
  const contentMode = level > 50 ? 'sentences' : 'words'
  const sentenceLength = level <= 50 ? 0 : level <= 65 ? 2 : level <= 80 ? 3 : 4
  const sequenceStepSeconds = Math.round(Math.max(1.5, 2.1 - Math.max(0, level - 51) * 0.012) * 10) / 10
  const wordCueSeconds = Math.round(Math.max(3.5, 12 - (level - 1) * 0.08) * 10) / 10
  const timeLimitSeconds =
    contentMode === 'sentences'
      ? Math.round(Math.max(25, 30 - ((level - 51) * 5) / 49) * 10) / 10
      : Math.round((32 - (level - 1) * 0.18) * 10) / 10
  return {
    level,
    levelCount: LEVELS_PER_SESSION,
    difficulty: level,
    tier: tier.name,
    tierDescription: tier.description,
    contentMode,
    sentenceLength,
    studyItemCount: 4,
    challengeStyle: contentMode === 'sentences' ? `${sentenceLength}-sign four-part assessment` : 'Four-part ISL assessment',
    challengeMode: 'structured-assessment',
    sequenceStepSeconds,
    masteryScore: level >= 81 ? 100 : 75,
    requiredCorrectAnswers: level >= 81 ? 4 : 3,
    questionCount: 4,
    optionCount: 4,
    timeLimitSeconds,
    cueVisibleSeconds: contentMode === 'sentences' ? timeLimitSeconds : wordCueSeconds,
    xpReward: 25 + level * 5,
  }
}

/**
 * @param {import('../types.js').LessonRecord} baseLesson
 * @param {number | string} value
 */
export function buildLevelLesson(baseLesson, value) {
  const config = getLevelConfig(value)
  const items = config.contentMode === 'sentences' ? buildSentenceItems(baseLesson, config) : buildWordItems(baseLesson, config)
  const quiz = buildAssessmentQuestions(baseLesson, config, items)

  return {
    ...baseLesson,
    sessionId: baseLesson.id,
    challengeId: progressKey(baseLesson.id, config.level),
    challengeLevel: config.level,
    levelCount: LEVELS_PER_SESSION,
    difficulty: config.difficulty,
    tier: config.tier,
    tierDescription: config.tierDescription,
    contentMode: config.contentMode,
    sentenceLength: config.sentenceLength,
    studyItemCount: config.studyItemCount,
    challengeStyle: config.challengeStyle,
    masteryScore: config.masteryScore,
    requiredCorrectAnswers: config.requiredCorrectAnswers,
    xpReward: config.xpReward,
    timeLimitSeconds: config.timeLimitSeconds,
    cueVisibleSeconds: config.cueVisibleSeconds,
    sequenceStepSeconds: config.sequenceStepSeconds,
    duration: baseLesson.duration + (config.contentMode === 'sentences' ? 3 : 0),
    assessmentSchemaVersion: 1,
    words: items,
    quiz,
  }
}

/**
 * @param {import('../types.js').LessonRecord} baseLesson
 * @param {import('../types.js').LevelConfig} config
 */
function buildWordItems(baseLesson, config) {
  if (baseLesson.words.length < 4) throw new Error(`${baseLesson.id} needs at least four word signs.`)
  return rotate([...baseLesson.words], config.level + baseLesson.order - 2).slice(0, 4)
}

/**
 * @param {import('../types.js').LessonRecord} baseLesson
 * @param {import('../types.js').LevelConfig} config
 */
function buildSentenceItems(baseLesson, config) {
  const pool = (baseLesson.sentences || []).filter((item) => item.signs.length === config.sentenceLength)
  const signVocabulary = [...baseLesson.words, ...(baseLesson.sentenceVocabulary || [])]
  if (pool.length < 4) throw new Error(`${baseLesson.id} needs at least four ${config.sentenceLength}-sign sentences.`)
  return rotate(pool, config.level + baseLesson.order)
    .slice(0, 4)
    .map((item) => ({
      ...item,
      resourceUrl: 'https://islrtc.nic.in/isl-dictionary/',
      sourceName: 'Indian Sign Language Research and Training Centre dictionary',
      sourceKind: 'official-dictionary-search',
      signSources: item.signs.map((term) => signVocabulary.find((word) => word.term === term)).filter(Boolean),
    }))
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} seed
 * @returns {T[]}
 */
function rotate(items, seed) {
  const shift = seed % items.length
  const rotated = [...items.slice(shift), ...items.slice(0, shift)]
  return seed % 2 ? rotated : [rotated[0], ...rotated.slice(1).reverse()]
}

/**
 * @param {string} sessionId
 * @param {number | string} level
 */
export function progressKey(sessionId, level) {
  return `${sessionId}:level:${normalizeLevel(level)}`
}

/** @param {string} value */
export function parseProgressKey(value) {
  const match = /^(.+):level:(\d+)$/.exec(value || '')
  if (!match) return { sessionId: value, level: 1 }
  return { sessionId: match[1], level: normalizeLevel(match[2]) }
}

export function buildLevelMap() {
  return Array.from({ length: LEVELS_PER_SESSION }, (_item, index) => getLevelConfig(index + 1))
}
