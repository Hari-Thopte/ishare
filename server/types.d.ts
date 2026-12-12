declare global {
  namespace Express {
    interface Request {
      user: UserRecord
    }
  }

  interface Error {
    statusCode?: number
    code?: string | number
  }
}

export interface ReviewReminderSettings {
  enabled: boolean
  channel: 'email' | 'push' | 'both'
  reminderHour: number
  pushEndpoint: string | null
  lastSentAt: string | null
}

export interface UserRecord {
  id: string
  name: string
  email: string
  passwordHash: string
  streak: number
  xp: number
  activityDates: string[]
  emailVerified: boolean
  isVerifiedReviewer: boolean
  role: 'learner' | 'teacher' | 'verified_reviewer' | 'admin'
  verificationNonce?: string | null
  passwordResetNonce?: string | null
  reviewReminders?: {
    enabled?: boolean
    channel?: 'email' | 'push' | 'both'
    reminderHour?: number
    pushEndpoint?: string | null
    lastSentAt?: Date | string | null
  }
  createdAt?: Date
  updatedAt?: Date
}

export type PublicUserRecord = Omit<UserRecord, 'passwordHash' | 'verificationNonce' | 'passwordResetNonce'>

export interface AttemptHistoryEntry {
  score: number
  practicedAt: Date | string
  incorrectTerms: string[]
}

export interface ProgressRecord {
  userId: string
  lessonId: string
  sessionId: string
  level: number
  completed: boolean
  score: number
  lastScore: number
  attempts: number
  xp: number
  practicedAt: Date | string
  masteredAt?: Date | string | null
  incorrectTerms: string[]
  reviewLevel?: number
  nextReviewAt?: Date | string | null
  attemptHistory?: AttemptHistoryEntry[]
}

export interface LandmarkPoint {
  x: number
  y: number
  z?: number
  visibility?: number
}

export interface ReviewRecord {
  reviewerId: string
  reviewerName: string
  status: 'approved' | 'rejected'
  feedback?: string
  reviewedAt: Date
}

export interface ContributionRecord {
  id: string
  term: string
  contributorId: string
  contributorName: string
  contributorRole: string
  consentRecord: {
    granted: boolean
    termsVersion: string
    capturedAt: Date
    allowPublicTraining: boolean
  }
  landmarks: LandmarkPoint[][]
  notes: string
  status: 'pending' | 'approved' | 'rejected'
  reviewedBy?: string | null
  reviewedAt?: Date | null
  feedback?: string
  reviews: ReviewRecord[]
  approvalsCount: number
  requiredApprovals: number
  approvedAt?: Date | null
  createdAt?: Date
  updatedAt?: Date
}

export interface SignReviewRecord {
  userId: string
  term: string
  mistakeCount: number
  leitnerBox: number
  intervalDays: number
  nextReviewDate: Date | string
  lastReviewedAt?: Date | string | null
}

export interface AdaptiveReviewTerm {
  term: string
  count: number
  leitnerBox: number
  intervalDays: number
  nextReviewDate: string
  lastReviewedAt?: Date | string | null
}

export interface MailOptions {
  to: string
  subject: string
  html: string
}

export interface MailerService {
  configured: boolean
  send: (options: MailOptions) => Promise<{ delivered: boolean }>
}

export interface AuditLogInput {
  action: string
  actorId: string
  actorName?: string
  targetUserId?: string
  targetUserName?: string
  previousRole?: string
  newRole?: string
  reason?: string
  timestamp?: Date
}

export interface LessonWord {
  term: string
  hindi?: string
  context: string
  resourceUrl: string
  sourceName: string
  sourceKind: string
  educatorReviewStatus: string
  reviewer: { verified?: boolean } | null
}

export interface SentenceBankItem {
  term: string
  signs: string[]
  context: string
  educatorReviewStatus: string
}

export interface LessonRecord {
  id: string
  slug: string
  order: number
  title: string
  eyebrow: string
  description: string
  level: string
  duration: number
  color: string
  sentences: SentenceBankItem[]
  sentenceVocabulary?: LessonWord[]
  words: LessonWord[]
  quiz: Array<{
    type: string
    promptTerm: string
    question: string
    options: string[]
    answer: number
  }>
}

export interface LevelConfig {
  level: number
  levelCount: number
  difficulty: number
  tier: string
  tierDescription: string
  contentMode: 'words' | 'sentences'
  sentenceLength: number
  studyItemCount: number
  challengeStyle: string
  challengeMode: string
  sequenceStepSeconds: number
  masteryScore: number
  requiredCorrectAnswers: number
  questionCount: number
  optionCount: number
  timeLimitSeconds: number
  cueVisibleSeconds: number
  xpReward: number
}

export interface SessionProgressItem {
  sessionId: string
  completedLevels: number
  easyCompletedLevels: number
  hardCompletedLevels: number
  easyCurrentLevel: number
  hardCurrentLevel: number
  easyUnlockedLevel: number
  hardUnlockedLevel: number
  easyComplete: boolean
  hardComplete: boolean
  currentLevel: number
  unlockedLevel: number
  complete: boolean
  attempts: number
  average: number
}

export interface SignProfile {
  handUsage: string
  location: string
  movement: string
  handshape: string
}

