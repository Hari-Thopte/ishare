import { CircleDot, RotateCcw, Trash2 } from 'lucide-react'
import { maxReferences } from './practiceCanvasUtils.js'

export function TeacherReferenceSetup({
  referenceTarget,
  setReferenceTarget,
  targets,
  hasSetupReference,
  setupReferenceCount,
  canRecord,
  capturing,
  onBeginCapture,
  onClearReferences,
}) {
  return (
    <details className="mt-5 border-t border-black/8 pt-4">
      <summary className="cursor-pointer text-xs font-bold text-[var(--muted)]">Teacher reference setup</summary>
      <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
        This setup area reveals answers. Learners do not need to choose a sign during practice.
      </p>
      <select
        aria-label="Reference answer"
        disabled={capturing}
        className="field mt-3 disabled:opacity-60"
        value={referenceTarget}
        onChange={(event) => setReferenceTarget(event.target.value)}
      >
        {targets.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <button
        disabled={!canRecord}
        onClick={() => onBeginCapture('reference', referenceTarget)}
        className="button button-ghost mt-3 w-full justify-center disabled:opacity-40"
      >
        {hasSetupReference ? <RotateCcw size={16} /> : <CircleDot size={17} />}
        {hasSetupReference
          ? setupReferenceCount < maxReferences
            ? 'Add another reference'
            : 'Refresh oldest reference'
          : 'Record correct reference'}
      </button>
      {hasSetupReference && (
        <button
          disabled={capturing}
          onClick={() => onClearReferences(referenceTarget)}
          className="mt-2 flex w-full items-center justify-center gap-2 py-2 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <Trash2 size={14} /> Clear {referenceTarget} references
        </button>
      )}
    </details>
  )
}
