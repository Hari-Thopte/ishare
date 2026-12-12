import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import { maxReferences } from './practiceCanvasUtils.js'

export function ScoreBar({ label, value }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[10px] font-bold uppercase tracking-[.1em]">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/55">
        <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

export function RecognitionResult({ recognition, onNextQuestion, canAdvance }) {
  if (!recognition) return null

  if (recognition.kind === 'reference') {
    return (
      <div className="rounded-[2rem] bg-[var(--lime)] p-6" aria-live="polite">
        <CheckCircle2 size={28} />
        <h3 className="mt-4 font-display text-2xl font-bold">Reference saved</h3>
        <p className="mt-2 text-xs leading-5 text-[var(--ink)]/60">
          {recognition.message}. {recognition.referenceCount}/{maxReferences} references stored; this example expects{' '}
          {recognition.expectedHands} hand{recognition.expectedHands === 1 ? '' : 's'}.
        </p>
      </div>
    )
  }

  if (recognition.kind === 'error' || !recognition.valid) {
    return (
      <div className="rounded-[2rem] bg-[var(--coral-soft)] p-6" aria-live="polite">
        <AlertTriangle size={27} />
        <h3 className="mt-4 font-display text-2xl font-bold">Recording incomplete</h3>
        <p className="mt-2 text-xs leading-5 text-[var(--ink)]/65">{recognition.message}</p>
      </div>
    )
  }

  if (recognition.kind === 'identification') {
    const bestLabel = recognition.label || recognition.bestMatch || 'Unknown sign'
    const resultMessage = recognition.answersQuestion
      ? `Correct. ${recognition.expectedLabel} answers the question.`
      : recognition.identified
        ? `I recognized ${recognition.label}, but the expected answer was ${recognition.expectedLabel}.`
        : `${recognition.message} The expected answer was ${recognition.expectedLabel}.`

    return (
      <div
        className={`rounded-[2rem] p-6 ${recognition.answersQuestion ? 'bg-[var(--lime)]' : recognition.ambiguous ? 'bg-[var(--yellow)]' : 'bg-[var(--coral-soft)]'}`}
        aria-live="polite"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[var(--ink)]/50">
              {recognition.answersQuestion
                ? 'Correct answer'
                : recognition.identified
                  ? 'Different sign detected'
                  : recognition.ambiguous
                    ? 'Close match'
                    : 'Not recognized'}
            </p>
            <h3 className="mt-1 font-display text-3xl font-bold tracking-[-.04em]">{bestLabel}</h3>
          </div>
          <span className="font-display text-3xl font-bold tracking-[-.05em]">{recognition.score}%</span>
        </div>
        <p className="mt-3 text-xs font-semibold leading-5 text-[var(--ink)]/65">{resultMessage}</p>
        <div className="mt-5 space-y-3" aria-label="Closest signs">
          {recognition.candidates?.map((candidate, index) => (
            <div key={candidate.label}>
              <div className="mb-1.5 flex justify-between text-[10px] font-bold uppercase tracking-[.1em]">
                <span>
                  {index + 1}. {candidate.label}
                </span>
                <span>{candidate.score}% match</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/55">
                <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${candidate.score}%` }} />
              </div>
            </div>
          ))}
        </div>
        {recognition.feedback?.[0] && (
          <p className="mt-5 text-xs font-semibold leading-5 text-[var(--ink)]/65">{recognition.feedback[0]}</p>
        )}
        {recognition.answersQuestion && canAdvance && (
          <button onClick={onNextQuestion} className="button button-dark mt-5 w-full justify-center">
            Next question
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={`rounded-[2rem] p-6 ${recognition.correct ? 'bg-[var(--lime)]' : 'bg-[var(--coral-soft)]'}`} aria-live="polite">
      <div className="flex items-center justify-between">
        <div
          className={`grid h-12 w-12 place-items-center rounded-full ${recognition.correct ? 'bg-[var(--dark-panel)] text-[var(--lime-bright)]' : 'bg-white/70 text-[var(--ink)]'}`}
        >
          {recognition.correct ? <CheckCircle2 size={25} /> : <XCircle size={25} />}
        </div>
        <span className="font-display text-4xl font-bold tracking-[-.05em]">{recognition.score}%</span>
      </div>
      <h3 className="mt-4 font-display text-2xl font-bold">{recognition.message}</h3>
      <p className="mt-1 text-[10px] font-bold uppercase tracking-[.12em] text-[var(--ink)]/45">
        Closest of {recognition.referenceCount || 1} references
      </p>
      {recognition.breakdown && (
        <div className="mt-5 space-y-3">
          {Object.entries(recognition.breakdown).map(([label, value]) => (
            <ScoreBar key={label} label={label} value={value} />
          ))}
        </div>
      )}
      {recognition.facialFeedback?.available && (
        <div className="mt-4 rounded-xl bg-black/5 p-3 text-xs font-semibold text-[var(--ink)]">
          <span className="font-bold">Facial grammar:</span> {recognition.facialFeedback.feedback}
        </div>
      )}
      {recognition.feedback?.[0] && <p className="mt-5 text-xs font-semibold leading-5 text-[var(--ink)]/65">{recognition.feedback[0]}</p>}
    </div>
  )
}
