import { Check, GraduationCap, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '../lib/api.js'
import { signPracticePrompts } from '../data/signVisuals.js'

/**
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   onCurriculumCreated?: (curriculum: { id: string, title: string }) => void,
 *   classrooms?: import('../types.d.ts').ClassroomRecord[]
 * }} props
 */
export function CurriculumBuilderModal({ isOpen, onClose, onCurriculumCreated, classrooms = [] }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [selectedTerms, setSelectedTerms] = useState(['Hello', 'Thank you', 'Help'])
  const [passThreshold, setPassThreshold] = useState(80)
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(60)
  const [selectedClassroomId, setSelectedClassroomId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const allAvailableSigns = Object.keys(signPracticePrompts || {})

  const toggleTerm = (term) => {
    setSelectedTerms((prev) => (prev.includes(term) ? prev.filter((t) => t !== term) : [...prev, term]))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim()) return setError('Please provide a curriculum title.')
    if (!selectedTerms.length) return setError('Select at least one sign for the curriculum.')

    setSubmitting(true)
    setError('')

    try {
      const res = await api('/classrooms/curricula', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          terms: selectedTerms,
          passThreshold: Number(passThreshold),
          timeLimitSeconds: Number(timeLimitSeconds),
          notes: '',
        }),
      })

      if (selectedClassroomId && res.curriculum?.id) {
        await api(`/classrooms/curricula/${res.curriculum.id}/assign`, {
          method: 'POST',
          body: JSON.stringify({ classroomId: selectedClassroomId }),
        })
      }

      onCurriculumCreated?.(res.curriculum)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to save curriculum.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2.5rem] bg-white p-6 shadow-2xl lg:p-8">
        <div className="flex items-center justify-between border-b border-black/8 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--lime)] font-bold text-[var(--ink)]">
              <GraduationCap size={20} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Curriculum Builder</h2>
              <p className="text-xs text-[var(--muted)]">Design custom ISL lesson packs tailored to your classroom.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-black/5" aria-label="Close curriculum builder">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-red-100 p-3 text-xs font-bold text-red-800" role="alert">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Title & Description */}
          <div>
            <label htmlFor="curriculum-title" className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Curriculum Title
            </label>
            <input
              id="curriculum-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Grade 4 - Everyday Conversations Pack"
              required
              className="mt-1 w-full rounded-xl border border-black/15 bg-white p-2.5 text-xs font-medium"
            />
          </div>

          <div>
            <label htmlFor="curriculum-desc" className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Description / Learning Goal
            </label>
            <textarea
              id="curriculum-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Focus on fluid two-handed greetings and question facial grammar."
              className="mt-1 w-full rounded-xl border border-black/15 bg-white p-2.5 text-xs font-medium"
            />
          </div>

          {/* Sign Catalog Selector */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Selected Signs ({selectedTerms.length})
              </span>
              <span className="text-[11px] text-[var(--muted)]">Click to add or remove signs</span>
            </div>

            <div className="mt-2 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-2xl border border-black/10 bg-black/[.02] p-3">
              {allAvailableSigns.map((term) => {
                const isSelected = selectedTerms.includes(term)
                return (
                  <button
                    key={term}
                    type="button"
                    onClick={() => toggleTerm(term)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      isSelected
                        ? 'bg-[var(--dark-panel)] text-white shadow-xs'
                        : 'bg-white text-[var(--ink)] border border-black/10 hover:bg-black/5'
                    }`}
                  >
                    {isSelected && <Check size={12} className="mr-1 inline text-[var(--lime)]" />}
                    {term}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Criteria Thresholds */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pass-threshold" className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Pass Threshold ({passThreshold}%)
              </label>
              <input
                id="pass-threshold"
                type="range"
                min={60}
                max={95}
                step={5}
                value={passThreshold}
                onChange={(e) => setPassThreshold(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--ink)]"
              />
            </div>

            <div>
              <label htmlFor="time-limit" className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Time Limit ({timeLimitSeconds}s)
              </label>
              <input
                id="time-limit"
                type="range"
                min={30}
                max={180}
                step={15}
                value={timeLimitSeconds}
                onChange={(e) => setTimeLimitSeconds(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--ink)]"
              />
            </div>
          </div>

          {/* Optional Classroom Assignment */}
          {classrooms.length > 0 && (
            <div>
              <label htmlFor="assign-classroom" className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Assign Directly to Classroom (Optional)
              </label>
              <select
                id="assign-classroom"
                value={selectedClassroomId}
                onChange={(e) => setSelectedClassroomId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-black/15 bg-white p-2.5 text-xs font-bold"
              >
                <option value="">Do not assign yet</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Submit */}
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={submitting} className="button button-dark flex-1 justify-center text-xs">
              {submitting ? 'Saving Curriculum...' : 'Publish Custom Curriculum'}
            </button>
            <button type="button" onClick={onClose} className="button button-ghost text-xs">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
