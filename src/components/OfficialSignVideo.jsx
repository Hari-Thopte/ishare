import { ExternalLink, Play, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

/**
 * @param {{
 *   term: string,
 *   resourceUrl: string,
 *   sourceName?: string,
 *   reviewStatus?: string,
 *   reviewer?: import('../types.d.ts').EducatorReviewer | null
 * }} props
 */
export function OfficialSignVideo({ term, resourceUrl, sourceName, reviewStatus, reviewer = null }) {
  const [loaded, setLoaded] = useState(false)
  const [showTranscript, setShowTranscript] = useState(false)
  // A string status alone is not review evidence. This deliberately fails closed
  // until the content record includes a named, verified educator and review date.
  const approved = Boolean(reviewStatus === 'approved' && reviewer?.name && reviewer?.verified === true && reviewer?.reviewedAt)
  const videoId = getYouTubeId(resourceUrl)
  const pageOrigin = typeof window === 'undefined' ? '' : window.location.origin

  if (!videoId)
    return (
      <a href={resourceUrl} target="_blank" rel="noreferrer" className="button button-ghost mt-4">
        <ExternalLink size={16} /> Open official demonstration
      </a>
    )

  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-black/8 bg-black/[.025]">
      {loaded ? (
        <div className="aspect-video bg-black">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1&origin=${encodeURIComponent(pageOrigin)}`}
            title={`Official ISLRTC demonstration for ${term}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      ) : (
        <button
          onClick={() => setLoaded(true)}
          className="group relative grid aspect-video w-full place-items-center overflow-hidden bg-[var(--dark-panel)] px-6 text-center text-white"
          aria-label={`Play official ${term} video`}
        >
          <img
            src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
            alt={`Official ${term} sign video preview`}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-75 transition group-hover:scale-[1.02]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/20" />
          <span className="relative z-10">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--coral)] transition-transform group-hover:scale-105">
              <Play size={23} fill="currentColor" />
            </span>
            <strong className="mt-4 block text-sm">Play official {term} video</strong>
            <small className="mt-1 block text-white/75">Privacy-enhanced YouTube player</small>
          </span>
        </button>
      )}
      <div className="grid gap-3 p-4 text-[11px] text-[var(--muted)] sm:grid-cols-[1fr_auto] sm:items-center">
        <span className="flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-[var(--green)]" /> Source: {sourceName || 'ISLRTC'}
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold sm:justify-end">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              approved ? 'bg-[var(--green)]/15 text-[var(--green)]' : 'bg-[var(--yellow)]/30 text-[var(--ink)]'
            }`}
          >
            {approved ? '✓ Educator Approved' : '⏳ Educator review pending'}
          </span>
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => setShowTranscript((value) => !value)}
            aria-expanded={showTranscript}
          >
            {showTranscript ? 'Hide transcript' : 'Captions & transcript'}
          </button>
          <a href={resourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">
            Open on YouTube <ExternalLink size={13} />
          </a>
        </span>
      </div>
      {showTranscript && (
        <div
          className="border-t border-black/8 bg-white px-4 py-3 text-xs leading-5 text-[var(--muted)]"
          role="region"
          aria-label={`Transcript for ${term}`}
        >
          <strong className="text-[var(--ink)]">Transcript note:</strong> This official demonstration is a visual ISL recording and may not
          include spoken captions. Use the term “{term}”, the source link, and a qualified ISL educator for language context. Do not treat
          this text as a signed-language transcript.
        </div>
      )}
    </div>
  )
}

function getYouTubeId(url = '') {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'youtu.be') return parsed.pathname.slice(1)
    if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) return parsed.pathname.split('/')[2]
    return parsed.searchParams.get('v')
  } catch {
    return ''
  }
}
