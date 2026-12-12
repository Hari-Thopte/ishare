import { CheckCircle2, Filter, ShieldAlert, Sparkles, XCircle } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'
import { useAuth } from '../context/AuthContext.jsx'

export function ModerationPage() {
  const { user } = useAuth()
  const [contributions, setContributions] = useState(/** @type {import('../types.d.ts').ContributionEntry[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('pending')
  const [submittingId, setSubmittingId] = useState(/** @type {string | null} */ (null))
  const [feedbackMap, setFeedbackMap] = useState(/** @type {Record<string, string>} */ ({}))
  const [actionSuccess, setActionSuccess] = useState('')
  const [actionError, setActionError] = useState('')

  const isReviewer = Boolean(user?.isVerifiedReviewer || user?.role === 'verified_reviewer')

  const loadContributions = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api(`/contributions?status=${filterStatus}`)
      setContributions(res.contributions || [])
    } catch {
      setContributions([])
    } finally {
      setLoading(false)
    }
  }, [filterStatus])

  useEffect(() => {
    if (isReviewer) loadContributions()
  }, [isReviewer, loadContributions])

  const handleReview = async (id, status) => {
    setSubmittingId(id)
    setActionSuccess('')
    setActionError('')
    try {
      const feedback = feedbackMap[id] || (status === 'approved' ? 'Verified accurate by educator' : 'Needs clearer hand framing')
      await api(`/contributions/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, feedback }),
      })
      setActionSuccess(`Contribution review recorded as ${status}.`)
      loadContributions()
    } catch (err) {
      setActionError(err.message || 'Review failed.')
    } finally {
      setSubmittingId(null)
    }
  }

  if (!isReviewer) {
    return (
      <div className="page-wrap">
        <div className="mt-12 rounded-[2rem] border border-[var(--coral)] bg-[var(--coral-soft)] p-8 text-center">
          <ShieldAlert size={40} className="mx-auto text-[var(--coral)]" />
          <h2 className="mt-4 font-display text-2xl font-bold">Verified Reviewers Only</h2>
          <p className="mt-2 text-xs leading-5 text-[var(--ink)]/70">
            Sign contribution moderation is reserved for certified educators and verified Deaf native signers.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="COMMUNITY GOVERNANCE"
        title="Sign Contribution Moderation"
        copy="Review landmark sequences recorded by community members and educators before they are approved for platform training."
        action={
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-bold text-[var(--ink)]">Verified Reviewer</span>
          </div>
        }
      />

      <div className="mt-8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-[var(--muted)]" />
          <span className="text-xs font-bold text-[var(--muted)]">Filter:</span>
          {['pending', 'approved', 'rejected'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`rounded-full px-3 py-1 text-xs font-bold capitalize transition-all ${
                filterStatus === status
                  ? 'bg-[var(--dark-panel)] text-white'
                  : 'bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-sunken)]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <button onClick={loadContributions} className="button button-ghost !px-3 !py-1.5 text-xs font-semibold">
          Refresh Queue
        </button>
      </div>

      {actionSuccess && (
        <div className="mt-4 rounded-xl bg-[var(--lime)] p-3 text-xs font-bold text-[var(--ink)]" role="status">
          ✓ {actionSuccess}
        </div>
      )}

      {actionError && (
        <div className="mt-4 rounded-xl bg-red-100 p-3 text-xs font-bold text-red-800" role="alert">
          ⚠️ {actionError}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-xs text-[var(--muted)]">Loading contributions...</p>
      ) : contributions.length === 0 ? (
        <div className="mt-8 rounded-[2rem] border border-dashed border-[var(--border)] p-12 text-center">
          <Sparkles size={36} className="mx-auto text-[var(--muted)]" />
          <h4 className="mt-4 font-display text-lg font-bold">No {filterStatus} contributions</h4>
          <p className="mt-1 text-xs text-[var(--muted)]">All community sign submissions in this category have been processed.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {contributions.map((c) => (
            <article key={c.id} className="rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--blue)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--ink)]">
                      {c.contributorRole?.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        c.status === 'approved'
                          ? 'bg-[var(--lime)] text-[var(--ink)]'
                          : c.status === 'rejected'
                            ? 'bg-[var(--coral-soft)] text-[var(--coral)]'
                            : 'bg-[var(--yellow)] text-[var(--ink)]'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-bold">{c.term}</h3>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Submitted by {c.contributorName} on {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—'} ·{' '}
                    {c.landmarks?.length || 0} landmark frames captured
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--muted)]">
                    {c.consentRecord?.allowPublicTraining ? '✓ Consented to AI training' : 'Private review only'}
                  </span>
                </div>
              </div>

              {c.notes && (
                <div className="mt-4 rounded-xl bg-black/[.02] p-3 text-xs text-[var(--ink)]">
                  <span className="font-bold">Contributor Notes:</span> {c.notes}
                </div>
              )}

              {c.status === 'pending' && (
                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <label className="block text-xs font-bold text-[var(--muted)]">
                    Reviewer Feedback
                    <input
                      type="text"
                      placeholder="e.g. Accurate wrist movement and finger shape verified..."
                      value={feedbackMap[c.id] || ''}
                      onChange={(e) => setFeedbackMap({ ...feedbackMap, [c.id]: e.target.value })}
                      className="field mt-1.5"
                    />
                  </label>

                  <div className="mt-4 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      disabled={submittingId === c.id}
                      onClick={() => handleReview(c.id, 'rejected')}
                      className="button button-ghost !text-[var(--coral)]"
                      aria-label={`Reject contribution for ${c.term}`}
                    >
                      <XCircle size={16} />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={submittingId === c.id}
                      onClick={() => handleReview(c.id, 'approved')}
                      className="button button-accent"
                      aria-label={`Approve contribution for ${c.term}`}
                    >
                      <CheckCircle2 size={16} />
                      Approve Sign
                    </button>
                  </div>
                </div>
              )}

              {c.feedback && c.status !== 'pending' && (
                <div className="mt-4 text-xs text-[var(--muted)]">
                  <strong>Review Feedback:</strong> {c.feedback}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
