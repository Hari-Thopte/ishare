import { AlertCircle, Plus, Video } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader.jsx'
import { ContributeSignModal } from '../components/ContributeSignModal.jsx'
import { api } from '../lib/api.js'

export function ContributorDashboardPage() {
  const [contributions, setContributions] = useState(/** @type {import('../types.d.ts').ContributionEntry[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)

  const loadContributions = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/contributions?mine=true')
      setContributions(data.contributions || [])
    } catch (err) {
      setError(err.message || 'Could not load your contributions.')
      setContributions([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadContributions()
  }, [loadContributions])

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="COMMUNITY EMPOWERMENT"
        title="Contributor Dashboard"
        copy="Track your recorded ISL signs, monitor independent educator reviews, and see your contributions enrich the dataset."
        action={
          <button type="button" onClick={() => setModalOpen(true)} className="button button-dark">
            <Plus size={16} /> Contribute New Sign
          </button>
        }
      />

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-[1.8rem] border border-black/8 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-[var(--muted)]">Total Submissions</p>
          <p className="mt-1 font-display text-3xl font-bold">{contributions.length}</p>
        </div>
        <div className="rounded-[1.8rem] border border-black/8 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-[var(--green)]">Approved for AI Training</p>
          <p className="mt-1 font-display text-3xl font-bold text-[var(--green)]">
            {contributions.filter((c) => c.status === 'approved').length}
          </p>
        </div>
        <div className="rounded-[1.8rem] border border-black/8 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-[var(--muted)]">Pending Review</p>
          <p className="mt-1 font-display text-3xl font-bold">{contributions.filter((c) => c.status === 'pending').length}</p>
        </div>
      </div>

      <div className="mt-8">
        <h3 className="font-display text-xl font-bold">Your Submitted Signs</h3>
        <p className="mt-1 text-xs text-[var(--muted)]">Each sign requires approval from two independent verified reviewers.</p>

        {loading ? (
          <p className="mt-6 text-xs text-[var(--muted)]">Loading your submissions...</p>
        ) : error ? (
          <div className="mt-6 rounded-[2rem] border border-red-200 bg-red-50 p-8 text-center" role="alert">
            <AlertCircle size={32} className="mx-auto text-red-700" />
            <p className="mt-3 text-sm font-bold text-red-900">{error}</p>
            <button type="button" onClick={loadContributions} className="button button-dark mt-4 text-xs">
              Try again
            </button>
          </div>
        ) : contributions.length === 0 ? (
          <div className="mt-6 rounded-[2rem] border border-dashed border-black/15 p-12 text-center">
            <Video size={40} className="mx-auto text-[var(--muted)]" />
            <h4 className="mt-4 font-display text-lg font-bold">No signs contributed yet</h4>
            <p className="mt-1 text-xs text-[var(--muted)] max-w-md mx-auto">
              Help build the open Indian Sign Language dataset by recording signs with your camera.
            </p>
            <button type="button" onClick={() => setModalOpen(true)} className="button button-dark mt-4">
              <Plus size={16} /> Record First Sign
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {contributions.map((item) => (
              <article key={item.id} className="rounded-[2rem] border border-black/8 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-2xl font-bold">{item.term}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          item.status === 'approved'
                            ? 'bg-[var(--lime)] text-[var(--ink)]'
                            : item.status === 'rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {item.status === 'approved'
                          ? 'Approved (2/2)'
                          : item.status === 'rejected'
                            ? 'Revision Requested'
                            : `Review in progress (${item.approvalsCount || 0}/2 approvals)`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Submitted on {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'} · {item.landmarks?.length || 0}{' '}
                      frames captured
                    </p>
                  </div>

                  <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-semibold text-[var(--muted)]">
                    {item.consentRecord?.allowPublicTraining ? '✓ Consented to open dataset' : 'Private review'}
                  </span>
                </div>

                {item.feedback && (
                  <div className="mt-4 rounded-xl bg-black/[.03] p-3 text-xs">
                    <span className="font-bold text-[var(--muted)]">Reviewer Feedback:</span>
                    <p className="mt-0.5 text-[var(--ink)]">{item.feedback}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <ContributeSignModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onContributed={() => {
          setModalOpen(false)
          loadContributions()
        }}
      />
    </div>
  )
}
