import { CheckCircle2, Shield, UploadCloud, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '../lib/api.js'

export function ContributeSignModal({
  open,
  onClose,
  recordedFrames = /** @type {import('../types.d.ts').RecordedFrame[]} */ ([]),
  targetTerm = '',
  onContributed = /** @type {(() => void)|undefined} */ (undefined),
}) {
  const [term, setTerm] = useState(targetTerm)
  const [contributorRole, setContributorRole] = useState('deaf_native_signer')
  const [notes, setNotes] = useState('')
  const [consentGranted, setConsentGranted] = useState(false)
  const [allowPublicTraining] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  if (!open) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!consentGranted) {
      setError('You must consent to data submission before continuing.')
      return
    }
    if (!term.trim()) {
      setError('Please provide a sign term name.')
      return
    }
    if (!recordedFrames || recordedFrames.length < 5) {
      setError('Please record at least 5 landmark frames before submitting.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await api('/contributions', {
        method: 'POST',
        body: JSON.stringify({
          term: term.trim(),
          contributorRole,
          consent: true,
          allowPublicTraining,
          landmarks: recordedFrames,
          notes,
        }),
      })
      setSuccess(true)
      if (onContributed) onContributed()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-[2rem] bg-white p-7 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--lime)]">
              <UploadCloud size={20} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Contribute an ISL Sign</h2>
              <p className="text-xs text-[var(--muted)]">Submitted for independent Deaf/ISL educator review</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-[var(--muted)] hover:bg-black/5" aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {success ? (
          <div className="my-8 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--lime)]">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold">Contribution Submitted</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Thank you for sharing your knowledge. Your sign recording is queued for review; it is not approved or published as
              educator-verified.
            </p>
            <button onClick={onClose} className="button button-dark mt-6 justify-center">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="contrib-term" className="field-label">
                Sign Term / Word
              </label>
              <input
                id="contrib-term"
                className="field mt-1"
                placeholder="e.g. Hello, Teacher, Water"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="contrib-role" className="field-label">
                Your Contributor Role
              </label>
              <select id="contrib-role" className="field mt-1" value={contributorRole} onChange={(e) => setContributorRole(e.target.value)}>
                <option value="deaf_native_signer">Deaf Native Signer</option>
                <option value="certified_educator">Certified ISL Educator</option>
                <option value="community_member">Community Signer / Learner</option>
              </select>
            </div>

            <div>
              <label htmlFor="contrib-notes" className="field-label">
                Linguistic Notes / Dialect Context
              </label>
              <textarea
                id="contrib-notes"
                className="field mt-1 min-h-[80px]"
                placeholder="Describe any regional variations (e.g. Northern vs Southern ISL) or specific handshape nuances..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="rounded-2xl bg-black/[.03] p-4 text-xs leading-5">
              <div className="flex items-center gap-2 font-bold">
                <Shield size={16} className="text-[var(--coral)]" /> Informed Consent & Privacy
              </div>
              <p className="mt-1 text-[var(--muted)]">
                I confirm that I am submitting landmark motion coordinates (not raw video). I consent to having this recording reviewed by
                Deaf educators and included in Ishare's community validation library.
              </p>
              <label className="mt-3 flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={consentGranted}
                  onChange={(e) => setConsentGranted(e.target.checked)}
                  className="h-4 w-4 accent-[var(--coral)]"
                  required
                />
                <span>I agree and provide informed consent</span>
              </label>
            </div>

            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={onClose} className="button button-ghost">
                Cancel
              </button>
              <button type="submit" disabled={submitting || !consentGranted} className="button button-dark">
                {submitting ? 'Submitting…' : 'Submit for review'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
