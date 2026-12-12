import { AlertCircle, ArrowLeft, ArrowRight, BrainCircuit, Check, Clock3, ExternalLink, RotateCcw, Trophy, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ErrorState, PageLoader } from '../components/AsyncState.jsx'
import { OfficialSignVideo } from '../components/OfficialSignVideo.jsx'
import { OnboardingCoach } from '../components/OnboardingCoach.jsx'
import { SignSequenceVisual } from '../components/SignSequenceVisual.jsx'
import { SignVisual } from '../components/SignVisual.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'
import { trackEvent } from '../lib/telemetry.js'

export function LessonPage() {
  const { slug, level: levelParam } = useParams()
  const challengeLevel = Math.min(100, Math.max(1, Number.parseInt(levelParam || '1', 10) || 1))
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const [lesson, setLesson] = useState(/** @type {import('../types.d.ts').LessonDetail | null} */ (null))
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [phase, setPhase] = useState('learn')
  const [wordIndex, setWordIndex] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState(/** @type {Array<{ correct: boolean, selected: number | null, selectedLabel?: string }>} */ ([]))
  const [selected, setSelected] = useState(/** @type {number | null} */ (null))
  const [checked, setChecked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedProgress, setSavedProgress] = useState(/** @type {import('../types.d.ts').ProgressEntry | null} */ (null))
  const [saveError, setSaveError] = useState('')
  const [timeLeft, setTimeLeft] = useState(0)
  const [previewIndex, setPreviewIndex] = useState(0)
  const [reviewIndex, setReviewIndex] = useState(0)

  const loadLesson = useCallback(async () => {
    setLoadState('loading')
    setLoadError('')
    try {
      const { lesson: item } = await api(`/lessons/${slug}?level=${challengeLevel}`)
      setLesson(item)
      setPhase('learn')
      setWordIndex(0)
      setQuestionIndex(0)
      setAnswers([])
      setSelected(null)
      setChecked(false)
      setSavedProgress(null)
      setSaveError('')
      setPreviewIndex(0)
      setReviewIndex(0)
      setLoadState('ready')
    } catch (error) {
      setLoadError(error.message)
      setLoadState('error')
    }
  }, [challengeLevel, slug])

  useEffect(() => {
    loadLesson()
  }, [loadLesson])

  const activeQuestion = lesson?.quiz?.[questionIndex]

  useEffect(() => {
    if (phase === 'quiz' && activeQuestion) {
      setTimeLeft(activeQuestion.timeLimitSeconds || 30)
      setPreviewIndex(0)
    }
  }, [activeQuestion, phase])

  useEffect(() => {
    if (phase !== 'quiz' || checked || !activeQuestion || timeLeft <= 0) return undefined
    const timer = window.setInterval(() => {
      setTimeLeft((current) => {
        const next = Math.max(0, Math.round((current - 0.1) * 10) / 10)
        if (next === 0) {
          setSelected(-1)
          setChecked(true)
        }
        return next
      })
    }, 100)
    return () => window.clearInterval(timer)
  }, [activeQuestion, checked, phase, timeLeft])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [phase, questionIndex, wordIndex])

  if (loadState === 'loading') return <PageLoader label="Preparing your lesson…" />
  if (loadState === 'error') return <ErrorState title="This lesson could not be opened." message={loadError} onRetry={loadLesson} />
  if (!lesson) return null

  const word = lesson.words[wordIndex]
  const question = lesson.quiz[questionIndex]
  const isSentenceLesson = lesson.contentMode === 'sentences'
  const isMeaningQuestion = question.showVisualCue === false
  const correctCount = answers.filter((answer) => answer.correct).length
  const incorrectCount = answers.length - correctCount
  const score = Math.round((correctCount / lesson.quiz.length) * 100)
  const masteryScore = lesson.masteryScore || 75
  const mastered = score >= masteryScore
  const reviewTerms = lesson.quiz.filter((_item, index) => answers[index]?.correct === false).map((item) => item.promptTerm)
  const reviewQuestion = lesson.quiz[reviewIndex] || lesson.quiz[0]
  const cueVisible = isSentenceLesson || checked || timeLeft > (question.timeLimitSeconds || 30) - (question.cueVisibleSeconds || 10)

  const nextWord = () => {
    if (wordIndex < lesson.words.length - 1) setWordIndex(wordIndex + 1)
    else setPhase('quiz')
  }

  const persistResult = async (finalScore, incorrectTerms = reviewTerms) => {
    setSaving(true)
    setSaveError('')
    try {
      const testedTerms = (lesson.quiz || []).map((item) => item.promptTerm).filter(Boolean)
      const correctlyAnsweredTerms = (lesson.quiz || [])
        .filter((_item, index) => answers[index]?.correct === true)
        .map((item) => item.promptTerm)
        .filter(Boolean)
      const result = await api(`/progress/${lesson.sessionId || lesson.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          level: lesson.challengeLevel,
          score: finalScore,
          incorrectTerms: [...new Set(incorrectTerms)],
          testedTerms: [...new Set(testedTerms)],
          correctTerms: [...new Set(correctlyAnsweredTerms)],
        }),
      })
      setSavedProgress(result.progress)
      window.dispatchEvent(new CustomEvent('ishare:progress-updated'))
      trackEvent('quiz_completed', {
        lessonId: lesson.sessionId || lesson.id,
        level: lesson.challengeLevel,
        score: finalScore,
        mastered: finalScore >= masteryScore,
      })
      refreshUser().catch(() => {})
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const advanceQuiz = () => {
    if (!checked) {
      setChecked(true)
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(selected === question.answer ? [40, 40, 40] : [100])
      }
      return
    }

    const nextAnswers = [
      ...answers,
      {
        correct: selected === question.answer,
        selected,
        selectedLabel: selected !== null && selected >= 0 ? question.options[selected] : 'No answer',
      },
    ]
    setAnswers(nextAnswers)
    setSelected(null)
    setChecked(false)
    if (questionIndex < lesson.quiz.length - 1) {
      setQuestionIndex(questionIndex + 1)
      return
    }

    const finalScore = Math.round((nextAnswers.filter((answer) => answer.correct).length / lesson.quiz.length) * 100)
    const incorrectTerms = lesson.quiz.filter((_item, index) => nextAnswers[index]?.correct === false).map((item) => item.promptTerm)
    const firstIncorrect = nextAnswers.findIndex((answer) => !answer.correct)
    setReviewIndex(firstIncorrect >= 0 ? firstIncorrect : 0)
    setPhase('result')
    persistResult(finalScore, incorrectTerms)
  }

  const restartQuiz = () => {
    setPhase('quiz')
    setQuestionIndex(0)
    setAnswers([])
    setSelected(null)
    setChecked(false)
    setSavedProgress(null)
    setSaveError('')
    setPreviewIndex(0)
    setReviewIndex(0)
  }

  const reviewLesson = () => {
    setPhase('learn')
    setWordIndex(0)
    setQuestionIndex(0)
    setAnswers([])
    setSelected(null)
    setChecked(false)
    setSavedProgress(null)
    setSaveError('')
    setPreviewIndex(0)
    setReviewIndex(0)
  }

  return (
    <div className="min-h-screen bg-[#f1f2ea] px-5 py-6 md:px-10 md:py-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center gap-5">
          <Link
            to={`/app/course/${slug}`}
            className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm"
            aria-label="Back to level map"
          >
            <ArrowLeft size={19} />
          </Link>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/8">
            <div
              className="h-full rounded-full bg-[var(--coral)] transition-all"
              style={{
                width:
                  phase === 'learn'
                    ? `${((wordIndex + 1) / lesson.words.length) * 55}%`
                    : phase === 'quiz'
                      ? `${55 + ((questionIndex + 1) / lesson.quiz.length) * 40}%`
                      : '100%',
              }}
            />
          </div>
          <span className="text-xs font-bold text-[var(--muted)]">
            {phase === 'learn'
              ? `${wordIndex + 1}/${lesson.words.length}`
              : phase === 'quiz'
                ? `${questionIndex + 1}/${lesson.quiz.length}`
                : 'DONE'}
          </span>
          <span className="rounded-full bg-[var(--dark-panel)] px-3 py-2 text-[10px] font-bold text-white">
            LEVEL {lesson.challengeLevel}/100
          </span>
        </div>

        {phase === 'learn' && (
          <>
            <section className="mt-8 overflow-hidden rounded-[2.5rem] bg-white shadow-[0_25px_70px_rgba(31,35,32,.08)]">
            <div className="grid min-h-[590px] lg:grid-cols-[1.08fr_.92fr]">
              <div className="relative grid min-h-[370px] place-items-center overflow-hidden p-8" style={{ background: lesson.color }}>
                <div className="absolute left-6 top-6 rounded-full bg-white/65 px-4 py-2 text-[10px] font-bold tracking-[.15em] backdrop-blur">
                  {lesson.tier.toUpperCase()} · LEVEL {lesson.challengeLevel} · {(lesson.challengeStyle || '').toUpperCase()}
                </div>
                <div className="absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-white/25" />
                {word.signs ? (
                  <SignSequenceVisual signs={word.signs} sentence={word.term} stepSeconds={lesson.sequenceStepSeconds} />
                ) : (
                  <SignVisual term={word.term} />
                )}
              </div>
              <div className="flex flex-col justify-between p-7 md:p-10">
                <div>
                  <p className="eyebrow">
                    {isSentenceLesson ? 'SENTENCE' : 'SIGN'} {String(wordIndex + 1).padStart(2, '0')}
                  </p>
                  <h1
                    className={`mt-4 font-display font-bold tracking-[-.055em] ${isSentenceLesson ? 'text-4xl leading-tight md:text-5xl' : 'text-6xl md:text-7xl'}`}
                  >
                    {word.term}
                  </h1>
                  {word.hindi && (
                    <p className="mt-1 font-display text-3xl text-[var(--muted)]" lang="hi">
                      {word.hindi}
                    </p>
                  )}
                  <div className="mt-8 rounded-2xl bg-black/[.035] p-5">
                    <p className="text-[10px] font-bold tracking-[.14em] text-[var(--muted)]">USE IT FOR</p>
                    <p className="mt-2 text-sm font-semibold">{word.context}</p>
                  </div>
                  <p className="mt-6 text-xs leading-5 text-[var(--muted)]">
                    {isSentenceLesson
                      ? 'The rigged 3D model performs each taught sign in the sentence order shown. ISL sentence order and facial grammar must be confirmed by a qualified Deaf/ISL educator.'
                      : 'The rigged 3D model demonstrates the handshape, body placement, and movement path. Use the official human demonstration to confirm exact palm orientation, timing, and facial expression.'}
                  </p>
                  {word.signSources ? (
                    <SentenceSources sources={word.signSources} />
                  ) : (
                    <OfficialSignVideo
                      term={word.term}
                      resourceUrl={word.resourceUrl}
                      sourceName={word.sourceName}
                      reviewStatus={word.educatorReviewStatus}
                      reviewer={word.reviewer}
                    />
                  )}
                </div>
                <button onClick={nextWord} className="button button-dark mt-8 w-full justify-center">
                  {wordIndex === lesson.words.length - 1 ? 'Start mastery check' : isSentenceLesson ? 'Next sentence' : 'Next sign'}{' '}
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </section>
            <OnboardingCoach mode="3d" />
          </>
        )}

        {phase === 'quiz' && (
          <section className="mx-auto mt-10 max-w-2xl rounded-[2.5rem] bg-white p-7 shadow-[0_25px_70px_rgba(31,35,32,.08)] md:p-11">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">
                  LEVEL {lesson.challengeLevel} · {(lesson.challengeStyle || '').toUpperCase()}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-[var(--muted)]">
                  <Clock3 size={14} /> {timeLeft.toFixed(1)} seconds
                </p>
              </div>
              <span className="rounded-full bg-black/5 px-3 py-1.5 text-[10px] font-bold">PASS {lesson.requiredCorrectAnswers || 3}/4</span>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[var(--purple)]/20 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.1em]">
                {questionTypeLabel(question.type)}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">
                {question.category === 'ISL_BASED' ? 'Avatar-based' : 'Understanding'}
              </span>
            </div>
            {lesson.assessmentSchemaVersion ? (
              <QuestionCue question={question} lesson={lesson} cueVisible={cueVisible} previewIndex={previewIndex} />
            ) : question.showVisualCue === false ? (
              <div className="mt-6 grid min-h-48 place-items-center rounded-[2rem] bg-[var(--purple)]/20 p-8 text-center">
                <div>
                  <BrainCircuit className="mx-auto" />
                  <p className="mt-3 text-sm font-bold">Meaning challenge</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">Choose from memory—this question intentionally has no animation hint.</p>
                </div>
              </div>
            ) : question.promptTerm && cueVisible ? (
              <div
                className="mt-6 grid max-h-[26rem] place-items-center overflow-hidden rounded-[2rem] p-4"
                style={{ background: lesson.color }}
              >
                {question.promptSigns ? (
                  <SignSequenceVisual
                    signs={question.promptSigns}
                    sentence={question.promptTerm}
                    stepSeconds={question.sequenceStepSeconds}
                    compact
                  />
                ) : (
                  <SignVisual term={question.promptTerm} accessibleLabel="Animated ISL movement cue. Choose the matching word below." />
                )}
              </div>
            ) : (
              <div className="mt-6 grid min-h-48 place-items-center rounded-[2rem] bg-black/[.035] p-8 text-center">
                <div>
                  <Clock3 className="mx-auto text-[var(--muted)]" />
                  <p className="mt-3 text-sm font-bold">The sign cue is hidden.</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">Recall it from memory before time runs out.</p>
                </div>
              </div>
            )}
            <h1 className="mt-7 font-display text-3xl font-bold leading-tight tracking-[-.045em]">
              {question.prompt || question.question}
            </h1>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">
              ISLRTC reference record · educator review {question.expertReviewStatus || 'pending'}
            </p>
            <div className="mt-6 space-y-3">
              {question.options.map((option, index) => {
                const isAnswer = index === question.answer
                const isSelected = selected === index
                const stateClass =
                  checked && isAnswer
                    ? 'border-[var(--green)] bg-[var(--lime)]/45'
                    : checked && isSelected
                      ? 'border-[var(--coral)] bg-[var(--coral)]/10'
                      : isSelected
                        ? 'border-[var(--coral)] bg-[var(--coral)]/8'
                        : 'border-black/8 hover:border-black/20'
                return (
                  <button
                    key={`${question.questionId}-${index}`}
                    disabled={checked}
                    onMouseEnter={() => question.signOptions && setPreviewIndex(index)}
                    onFocus={() => question.signOptions && setPreviewIndex(index)}
                    onClick={() => {
                      setSelected(index)
                      if (question.signOptions) setPreviewIndex(index)
                    }}
                    aria-pressed={isSelected}
                    className={`flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left text-sm font-bold transition disabled:cursor-default ${stateClass}`}
                  >
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full text-xs ${checked && isAnswer ? 'bg-[var(--green)] text-white' : checked && isSelected ? 'bg-[var(--coral)] text-white' : isSelected ? 'bg-[var(--coral)] text-white' : 'bg-black/5'}`}
                    >
                      {checked && isAnswer ? (
                        <Check size={15} />
                      ) : checked && isSelected ? (
                        <X size={15} />
                      ) : (
                        String.fromCharCode(65 + index)
                      )}
                    </span>
                    <span>
                      {option}
                      {question.signOptions && (
                        <small className="mt-0.5 block font-medium text-[var(--muted)]">
                          {previewIndex === index ? 'Playing above' : 'Preview this avatar sign'}
                        </small>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
            {checked && lesson.assessmentSchemaVersion && (
              <p
                className={`mt-5 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${selected === question.answer ? 'bg-[var(--lime)]/45' : 'bg-[var(--coral-soft)]/35'}`}
                role="status"
              >
                {selected === question.answer ? <Check size={17} /> : <AlertCircle size={17} />}
                {selected === question.answer
                  ? `Correct — the answer is ${question.correctAnswerLabel}.`
                  : `Not quite. The correct answer is ${question.correctAnswerLabel}.`}
              </p>
            )}
            {checked && !lesson.assessmentSchemaVersion && (
              <p
                className={`mt-5 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${selected === question.answer ? 'bg-[var(--lime)]/45' : 'bg-[var(--coral-soft)]/35'}`}
                role="status"
              >
                {selected === question.answer ? <Check size={17} /> : <AlertCircle size={17} />}
                {selected === question.answer
                  ? isMeaningQuestion
                    ? 'Correct—that meaning matches the selected sign.'
                    : `Correct—this cue matches the ${isSentenceLesson ? 'sentence' : 'sign'}.`
                  : `Not quite. The matching ${isSentenceLesson ? 'sentence' : 'sign'} is ${question.options[question.answer]}.`}
              </p>
            )}
            <button
              disabled={selected === null}
              onClick={advanceQuiz}
              className="button button-dark mt-7 w-full justify-center disabled:opacity-40"
            >
              {!checked
                ? 'Check answer'
                : questionIndex === lesson.quiz.length - 1
                  ? 'See my result'
                  : isSentenceLesson
                    ? 'Next sentence'
                    : 'Next sign'}{' '}
              <ArrowRight size={18} />
            </button>
          </section>
        )}

        {phase === 'result' && lesson.assessmentSchemaVersion && (
          <section className="mx-auto mt-12 max-w-4xl rounded-[2.5rem] bg-white p-7 shadow-[0_25px_70px_rgba(31,35,32,.08)] md:p-11">
            <div className="text-center">
              <div
                className={`mx-auto grid h-24 w-24 place-items-center rounded-full ${mastered ? 'bg-[var(--lime)]' : 'bg-[var(--yellow)]'}`}
              >
                <Trophy size={42} />
              </div>
              <p className="eyebrow mt-7">{mastered ? 'LEVEL COMPLETE' : 'REVIEW AND RETRY'}</p>
              <h1 className="mt-3 font-display text-5xl font-bold tracking-[-.055em]">
                {correctCount}/4 · {score}%
              </h1>
              <p className="mt-3 font-display text-2xl font-bold">{resultMessage(correctCount)}</p>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[var(--muted)]">
                {mastered
                  ? `Level ${lesson.challengeLevel} is complete. The next level unlocks after this result is saved.`
                  : `You need ${lesson.requiredCorrectAnswers || 3} correct answers to complete this level.`}
              </p>
            </div>

            <div className="mt-7 grid grid-cols-3 gap-3 text-center">
              <ResultMetric label="Score" value={`${correctCount}/4`} />
              <ResultMetric label="Correct" value={correctCount} tone="success" />
              <ResultMetric label="Incorrect" value={incorrectCount} tone="warning" />
            </div>

            <div className="mt-9">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="eyebrow">ANSWER REVIEW</p>
                  <h2 className="mt-1 font-display text-2xl font-bold">Check every question and replay its correct sign</h2>
                </div>
                <span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${mastered ? 'bg-[var(--lime)]' : 'bg-[var(--yellow)]'}`}>
                  {mastered ? 'COMPLETE' : 'NOT YET COMPLETE'}
                </span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {lesson.quiz.map((item, index) => {
                  const answer = answers[index]
                  const active = reviewIndex === index
                  return (
                    <button
                      type="button"
                      key={item.questionId}
                      onClick={() => setReviewIndex(index)}
                      aria-pressed={active}
                      className={`rounded-2xl border-2 p-4 text-left transition ${active ? 'border-[var(--ink)] bg-black/[.035]' : answer?.correct ? 'border-[var(--green)]/40' : 'border-[var(--coral)]/35'}`}
                    >
                      <span className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[.1em]">
                        Question {index + 1}
                        <span className={answer?.correct ? 'text-[var(--green)]' : 'text-[var(--coral)]'}>
                          {answer?.correct ? 'Correct' : 'Incorrect'}
                        </span>
                      </span>
                      <strong className="mt-2 block text-sm">{questionTypeLabel(item.type)}</strong>
                      <span className="mt-1 block text-xs text-[var(--muted)]">Correct answer: {item.correctAnswerLabel}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-7 rounded-[2rem] border border-black/8 p-5 md:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">CORRECT ISL REVIEW</p>
                  <h2 className="mt-1 font-display text-2xl font-bold">{reviewQuestion.correctAnswerLabel}</h2>
                </div>
                <a
                  href={reviewQuestion.reference?.resourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-4"
                >
                  Open ISLRTC reference <ExternalLink size={13} />
                </a>
              </div>
              <div className="mx-auto mt-5 max-w-md overflow-hidden rounded-[2rem]" style={{ background: lesson.color }}>
                <AssessmentSign
                  sign={reviewQuestion.reviewSign}
                  accessibleLabel={`Correct ISL review for ${reviewQuestion.correctAnswerLabel}`}
                />
              </div>
              <p className="mt-4 text-center text-[10px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">
                Use replay, 0.25× to 1.5× speed, rotate, zoom, and reset view · educator review {reviewQuestion.expertReviewStatus}
              </p>
            </div>

            {saving && (
              <p className="mt-6 text-center text-sm font-semibold text-[var(--muted)]" role="status">
                Saving this attempt…
              </p>
            )}
            {savedProgress && (
              <p className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-[var(--green)]" role="status">
                <Check size={17} /> Attempt {savedProgress.attempts} saved · Best {savedProgress.score}%
              </p>
            )}
            {saveError && (
              <div className="mt-6 rounded-2xl bg-red-50 p-4 text-center text-sm text-red-700" role="alert">
                <p>{saveError}</p>
                <button onClick={() => persistResult(score)} className="mt-3 font-bold underline">
                  Retry saving
                </button>
              </div>
            )}

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <button onClick={reviewLesson} className="button button-ghost justify-center">
                Review lesson
              </button>
              <button disabled={saving} onClick={restartQuiz} className="button button-ghost justify-center disabled:opacity-40">
                <RotateCcw size={17} /> Retry level
              </button>
              {mastered && (
                <button
                  disabled={saving || !savedProgress}
                  onClick={() =>
                    navigate(lesson.challengeLevel < 100 ? `/app/lesson/${slug}/${lesson.challengeLevel + 1}` : `/app/course/${slug}`)
                  }
                  className="button button-dark justify-center disabled:opacity-40"
                >
                  {lesson.challengeLevel < 100 ? `Start level ${lesson.challengeLevel + 1}` : 'Completed course'} <ArrowRight size={17} />
                </button>
              )}
            </div>
          </section>
        )}

        {phase === 'result' && !lesson.assessmentSchemaVersion && (
          <section className="mx-auto mt-12 max-w-2xl rounded-[2.5rem] bg-white p-8 text-center shadow-[0_25px_70px_rgba(31,35,32,.08)] md:p-12">
            <div
              className={`mx-auto grid h-24 w-24 place-items-center rounded-full ${mastered ? 'bg-[var(--lime)]' : 'bg-[var(--yellow)]'}`}
            >
              <Trophy size={42} />
            </div>
            <p className="eyebrow mt-7">{mastered ? 'MASTERY UNLOCKED' : 'ONE MORE ROUND'}</p>
            <h1 className="mt-3 font-display text-5xl font-bold tracking-[-.055em]">You scored {score}%</h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[var(--muted)]">
              {mastered
                ? `Level ${lesson.challengeLevel} is complete. You earned ${lesson.xpReward} XP and unlocked the next challenge.`
                : `You need ${masteryScore}% to master this level. Review the signs below, then try again.`}
            </p>
            {!mastered && reviewTerms.length > 0 && (
              <div className="mt-6 rounded-2xl bg-black/[.035] p-4 text-sm">
                <span className="font-bold">Review:</span> {reviewTerms.join(', ')}
              </div>
            )}
            {saving && (
              <p className="mt-6 text-sm font-semibold text-[var(--muted)]" role="status">
                Saving this attempt…
              </p>
            )}
            {savedProgress && (
              <p className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-[var(--green)]" role="status">
                <Check size={17} /> Attempt {savedProgress.attempts} saved · Best {savedProgress.score}%
              </p>
            )}
            {saveError && (
              <div className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700" role="alert">
                <p>{saveError}</p>
                <button onClick={() => persistResult(score)} className="mt-3 font-bold underline">
                  Retry saving
                </button>
              </div>
            )}
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <button onClick={reviewLesson} className="button button-ghost justify-center">
                <RotateCcw size={17} /> Review signs
              </button>
              {mastered ? (
                <button
                  disabled={saving || !savedProgress}
                  onClick={() =>
                    navigate(lesson.challengeLevel < 100 ? `/app/lesson/${slug}/${lesson.challengeLevel + 1}` : `/app/course/${slug}`)
                  }
                  className="button button-dark justify-center disabled:opacity-40"
                >
                  {lesson.challengeLevel < 100 ? `Start level ${lesson.challengeLevel + 1}` : 'View completed course'}{' '}
                  <ArrowRight size={17} />
                </button>
              ) : (
                <button disabled={saving} onClick={restartQuiz} className="button button-dark justify-center">
                  <RotateCcw size={17} /> Try quiz again
                </button>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function ResultMetric({ label, value, tone = 'neutral' }) {
  const background = tone === 'success' ? 'bg-[var(--lime)]/45' : tone === 'warning' ? 'bg-[var(--coral-soft)]/35' : 'bg-black/[.035]'
  return (
    <div className={`rounded-2xl p-4 ${background}`}>
      <span className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">{label}</span>
      <strong className="mt-1 block font-display text-3xl">{value}</strong>
    </div>
  )
}

function resultMessage(correctCount) {
  if (correctCount === 4) return 'Excellent!'
  if (correctCount === 3) return 'Great job!'
  if (correctCount === 2) return 'Keep practicing!'
  return 'Review the signs and try again.'
}

function QuestionCue({ question, lesson, cueVisible, previewIndex }) {
  if (question.type === 'MEANING_TO_ISL') {
    const option = question.signOptions?.[previewIndex] || question.signOptions?.[0]
    return (
      <div className="mt-6 overflow-hidden rounded-[2rem] p-4" style={{ background: lesson.color }}>
        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[.12em] text-[var(--ink)]/55">
          Previewing sign option {String.fromCharCode(65 + previewIndex)}
        </p>
        <div className="relative h-[17rem]">
          <AssessmentSign
            sign={option}
            compact
            accessibleLabel={`Animated preview for sign option ${String.fromCharCode(65 + previewIndex)}`}
          />
        </div>
      </div>
    )
  }

  if (question.type === 'ISL_TO_MEANING' && cueVisible) {
    return (
      <div className="mt-6 overflow-hidden rounded-[2rem] p-4" style={{ background: lesson.color }}>
        <div className="relative h-[17rem]">
          <AssessmentSign sign={question.reviewSign} compact accessibleLabel="Animated ISL question cue" />
        </div>
      </div>
    )
  }

  if (question.type === 'ISL_TO_MEANING') {
    return (
      <div className="mt-6 grid min-h-48 place-items-center rounded-[2rem] bg-black/[.035] p-8 text-center">
        <div>
          <Clock3 className="mx-auto text-[var(--muted)]" />
          <p className="mt-3 text-sm font-bold">The sign cue is hidden.</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Recall the ISL movement before time runs out.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-6 grid min-h-44 place-items-center rounded-[2rem] bg-[var(--purple)]/20 p-8 text-center">
      <div>
        <BrainCircuit className="mx-auto" />
        <p className="mt-3 text-sm font-bold">{question.type === 'ISL_APPLICATION' ? 'Practical ISL situation' : 'ISL knowledge check'}</p>
        <p className="mt-1 text-xs text-[var(--muted)]">Apply what you learned about hand use, position, movement, and context.</p>
      </div>
    </div>
  )
}

function AssessmentSign({ sign, compact = false, accessibleLabel }) {
  if (!sign) return null
  if (sign.signs?.length > 1) {
    return (
      <SignSequenceVisual
        signs={sign.signs}
        sentence={accessibleLabel}
        stepSeconds={1.9}
        compact={compact}
        hideLabels={compact}
        accessibleLabel={accessibleLabel}
      />
    )
  }
  return <SignVisual term={sign.term} compact={compact} accessibleLabel={accessibleLabel} showCaption={!compact} controls={!compact} />
}

function questionTypeLabel(type) {
  const labels = {
    ISL_TO_MEANING: '1 · ISL to meaning',
    MEANING_TO_ISL: '2 · Meaning to ISL',
    ISL_KNOWLEDGE: '3 · ISL knowledge',
    ISL_APPLICATION: '4 · Practical application',
  }
  return labels[type] || 'ISL assessment'
}

function SentenceSources({ sources }) {
  return (
    <div className="mt-5 rounded-2xl border border-black/8 bg-black/[.025] p-4">
      <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[var(--muted)]">Official references for each sign</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {sources.map((source, index) => (
          <a
            key={`${source.term}-${index}`}
            href={source.resourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-bold shadow-sm"
          >
            {index + 1}. {source.term} <ExternalLink size={12} />
          </a>
        ))}
      </div>
      <p className="mt-3 text-[10px] leading-4 text-[var(--muted)]">Sentence grammar and transitions are pending educator review.</p>
    </div>
  )
}
