export interface UserProfile {
  id: string
  name: string
  email: string
  streak: number
  xp: number
  activityDates: string[]
  emailVerified: boolean
  isVerifiedReviewer: boolean
  role: 'learner' | 'teacher' | 'verified_reviewer' | 'admin'
}

export interface LandmarkPoint {
  x: number
  y: number
  z?: number
  visibility?: number
}

export type RecordedFrame =
  | LandmarkPoint[]
  | {
      frame?: number
      timestamp?: number
      pose?: Array<LandmarkPoint | [number, number]>
      face?: Array<LandmarkPoint | [number, number]>
      hands?: Array<LandmarkPoint[] | { label?: string; landmarks?: LandmarkPoint[]; points?: Array<[number, number]> }>
    }

export interface AdaptiveReviewTerm {
  term: string
  count: number
  leitnerBox: number
  intervalDays: number
  nextReviewDate: string
  lastReviewedAt?: string | null
  repetitionStage?: string
  dueForReview: boolean
}

export interface AdaptiveReviewResponse {
  terms: AdaptiveReviewTerm[]
  totalMistakes: number
  recommendedDrill: string[]
  spacedSchedule: {
    dueToday: number
    upcomingInterval: number
  }
}

export interface AssignedLesson {
  slug: string
  title: string
  dueAt?: string | null
}

export interface WeakSignStat {
  term: string
  count: number
}

export interface StudentProgressReport {
  id: string
  name: string
  xp?: number
  streak?: number
  completedLevels: number
  attempts?: number
  averageScore: number
  assignedLessonsCompleted?: number
  lastPracticedAt?: string | null
  weakSigns: WeakSignStat[]
}

export interface ClassroomLessonBreakdown {
  slug: string
  title: string
  dueAt?: string | null
  attemptedStudents: number
  completedStudents: number
  averageScore: number
}

export interface ClassroomSummaryStats {
  totalStudents: number
  activeStudents: number
  averageScore: number
  totalCompletedLevels: number
  totalXp: number
  assignmentCompletionRate: number
}

export interface ClassroomRecord {
  id: string
  name: string
  code: string
  teacherId: string
  teacherName: string
  isTeacher?: boolean
  studentCount?: number
  assignedLessons?: AssignedLesson[]
  students?: Array<{ id: string; name: string; xp?: number; streak?: number }>
  studentReports?: StudentProgressReport[]
  mostMissedSigns?: WeakSignStat[]
  summary?: ClassroomSummaryStats
  lessonBreakdown?: ClassroomLessonBreakdown[]
}

export interface ClassroomProgressReport {
  classroom: ClassroomRecord
  summary: ClassroomSummaryStats
  lessonBreakdown: ClassroomLessonBreakdown[]
  studentReports: StudentProgressReport[]
  mostMissedSigns: WeakSignStat[]
  generatedAt: string
}

export interface EducatorReviewer {
  name: string
  verified: boolean
  reviewedAt?: string | null
}

export interface SignReference {
  sourceName: string
  sourceKind: 'official-dictionary-video' | 'official-dictionary-search'
  resourceUrl: string
  educatorReviewStatus: string
  reviewedBy: string | null
  reviewedAt: string | null
  datasetId: string | null
}

export interface AuditLogEntry {
  id: string
  action: string
  actorId: string
  actorName?: string
  targetUserId?: string
  targetUserName?: string
  previousRole?: string
  newRole?: string
  reason?: string
  timestamp: string
}

export interface ContributionEntry {
  id: string
  term: string
  contributorId: string
  contributorName: string
  contributorRole: string
  consentRecord?: {
    granted: boolean
    termsVersion?: string
    capturedAt?: string
    allowPublicTraining?: boolean
  }
  notes: string
  landmarks: RecordedFrame[]
  status: 'pending' | 'approved' | 'rejected'
  approvalsCount: number
  requiredApprovals: number
  feedback?: string
  createdAt?: string
}

export interface PracticeAccessStatus {
  unlocked: boolean
  completedCount?: number
  requiredCount?: number
  requiredLevel?: number
  remaining?: number
  remainingLevels?: number
  completedSessions?: string[]
  completedLevels?: number
  recommendedSlug?: string | null
}

export interface LessonSummary {
  id: string
  slug: string
  order: number
  title: string
  eyebrow?: string
  description: string
  level: string
  duration: number
  color?: string
  words?: Array<{ term: string; hindi?: string; context: string; resourceUrl?: string; sourceName?: string }>
}

export interface SessionProgressSummary {
  sessionId: string
  completedLevels: number
  easyCompletedLevels: number
  hardCompletedLevels: number
  easyCurrentLevel: number
  hardCurrentLevel: number
  easyUnlockedLevel?: number
  hardUnlockedLevel?: number
  easyComplete: boolean
  hardComplete: boolean
  currentLevel: number
  unlockedLevel?: number
  complete: boolean
  attempts: number
  average: number
}

export interface ProgressEntry {
  lessonId: string
  sessionId?: string
  level?: number
  completed: boolean
  score: number
  attempts?: number
  xp?: number
}

export interface ProgressSummaryStats {
  completed: number
  total: number
  average: number
  attempts: number
  weeklyMastered: number
  masteryScore: number
  nextMasteryScore?: number
  xp: number
  streak: number
  recommendedLessonId?: string | null
  recommendedLevel?: number
  recommendations?: Array<{ lessonId: string; level: number; reason: string }>
}

export interface LessonDetail extends LessonSummary {
  sessionId: string
  challengeId: string
  challengeLevel: number
  levelCount: number
  tier: string
  tierDescription: string
  contentMode: 'words' | 'sentences'
  sentenceLength: number
  challengeStyle?: string
  assessmentSchemaVersion?: number
  masteryScore: number
  requiredCorrectAnswers: number
  xpReward: number
  timeLimitSeconds: number
  cueVisibleSeconds: number
  sequenceStepSeconds: number
  words: Array<{
    term: string
    hindi?: string
    context: string
    resourceUrl: string
    sourceName?: string
    educatorReviewStatus?: string
    reviewer?: EducatorReviewer | null
    signs?: string[]
    signSources?: Array<{ term: string; resourceUrl: string; sourceName?: string }>
  }>
  quiz: Array<{
    questionId?: string
    type: string
    category?: string
    promptTerm: string
    promptSigns?: string[]
    prompt?: string
    showVisualCue?: boolean
    timeLimitSeconds?: number
    cueVisibleSeconds?: number
    sequenceStepSeconds?: number
    expertReviewStatus?: string
    question: string
    options: string[]
    signOptions?: Array<{ term: string; label?: string; signs?: string[]; sequence?: string[] }>
    answer: number
    targetIndex?: number
    correctAnswerLabel?: string
    reference?: { resourceUrl?: string; sourceName?: string; educatorReviewStatus?: string }
    reviewSign?: string
  }>
}

export interface LevelEntry {
  level: number
  tier: string
  tierDescription?: string
  contentMode: 'words' | 'sentences'
  sentenceLength?: number
  studyItemCount?: number
  questionCount?: number
  challengeStyle?: string
  masteryScore: number
  xpReward: number
}

export interface AuthContextValue {
  user: UserProfile | null
  loading: boolean
  login: (values: { email: string; password: string }) => Promise<UserProfile>
  register: (values: { name: string; email: string; password: string }) => Promise<UserProfile>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  clearUser: () => void
}

export interface LanguageContextValue {
  language: string
  setLanguage: (code: string) => void
  supportedLanguages: ReadonlyArray<{ code: string; name: string; nativeName: string }>
  t: (key: string, values?: Record<string, string | number>) => string
  tr: (value: string) => string
}

export interface ComparatorFrame {
  pose?: Array<[number, number]>
  hands?: Array<{ points?: Array<[number, number]> }>
}

export interface PracticeFrame extends ComparatorFrame {
  face?: Array<[number, number]>
}

export interface CaptureSession {
  mode: string
  target: string
  startedAt: number
  lastSample: number
  frames: PracticeFrame[]
}

export interface ProgressPageData {
  progress: ProgressEntry[]
  sessionProgress: Array<{
    sessionId: string
    completedLevels: number
    average: number
    attempts: number
    complete?: boolean
    currentLevel?: number
  }>
  summary: ProgressSummaryStats
}


