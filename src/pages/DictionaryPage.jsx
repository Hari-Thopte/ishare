import { BookOpen, ExternalLink, Play, Search, Video } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.jsx'
import { OfficialSignVideo } from '../components/OfficialSignVideo.jsx'
import { officialSignVideos, islrtcDictionaryUrl, getISLReference } from '../data/islReferences.js'
import { signPracticePrompts } from '../data/signVisuals.js'

const dictionaryEntries = [
  { term: 'Hello', category: 'Greetings', meaning: 'Standard Indian Sign Language greeting; open hand raised towards forehead/temple.' },
  { term: 'Good morning', category: 'Greetings', meaning: 'Two-part sign: Good (thumbs up) followed by Morning (sun rising gesture).' },
  { term: 'Thank you', category: 'Greetings', meaning: 'Flat hand moving forward from chin with courteous expression.' },
  { term: 'Goodbye', category: 'Greetings', meaning: 'Waving hand gesture with palm facing the conversational partner.' },
  { term: 'Sorry', category: 'Greetings', meaning: 'Closed fist making a gentle circular motion over the chest.' },
  { term: 'Happy', category: 'Everyday', meaning: 'Open hand brushing upward on the chest with a cheerful expression.' },
  { term: 'Please', category: 'Everyday', meaning: 'Flat hand rubbing in circular motion over center of chest.' },
  { term: 'Help', category: 'Emergency', meaning: 'Closed fist with thumb up placed upon open flat non-dominant palm, moving upwards.' },
  { term: 'Emergency', category: 'Emergency', meaning: 'Rapid motion indicating urgent situation requiring immediate intervention.' },
  { term: 'Doctor', category: 'Emergency', meaning: 'Two fingers tapping radial pulse on wrist of opposite hand.' },
  { term: 'Medicine', category: 'Emergency', meaning: 'Middle finger grinding into palm of opposite hand (pestle/mortar gesture).' },
  {
    term: 'Pain',
    category: 'Emergency',
    meaning: 'Index fingers pointing towards each other with inward twisting motion at site of ache.',
  },
  { term: 'Water', category: 'Everyday', meaning: 'W handshape or index touching side of chin/mouth.' },
  { term: 'Food', category: 'Everyday', meaning: 'Gathered fingers touching lips repeatedly representing eating.' },
  { term: 'Mother', category: 'Family', meaning: 'Open hand touching thumb to side of chin or cheek.' },
  { term: 'Father', category: 'Family', meaning: 'Open hand touching thumb to temple or forehead.' },
  { term: 'Friend', category: 'Family', meaning: 'Interlocking index fingers demonstrating mutual bond.' },
  { term: 'Teacher', category: 'Family', meaning: 'Two flat hands moving forward from temples followed by person indicator.' },
  { term: 'One', category: 'Numbers', meaning: 'Index finger pointing upward with palm facing inward/forward.' },
  { term: 'Two', category: 'Numbers', meaning: 'Index and middle fingers extended upward in V-shape.' },
  { term: 'Three', category: 'Numbers', meaning: 'Three fingers extended upward representing three units.' },
  { term: 'Four', category: 'Numbers', meaning: 'Four fingers extended upward with thumb tucked across palm.' },
  { term: 'Five', category: 'Numbers', meaning: 'All five fingers splayed outward facing conversational partner.' },
  { term: 'Six', category: 'Numbers', meaning: 'ISLRTC standard handshape representing six units.' },
  { term: 'Seven', category: 'Numbers', meaning: 'ISLRTC standard handshape representing seven units.' },
  { term: 'Eight', category: 'Numbers', meaning: 'ISLRTC standard handshape representing eight units.' },
  { term: 'Nine', category: 'Numbers', meaning: 'ISLRTC standard handshape representing nine units.' },
  { term: 'Ten', category: 'Numbers', meaning: 'Thumb shaking or rapid hand movement representing ten units.' },
  { term: 'What', category: 'Questions', meaning: 'Both hands open palms upward moving side to side with furrowed brow.' },
  { term: 'Where', category: 'Questions', meaning: 'Index finger pointing upward shaking side to side with questioning head tilt.' },
  { term: 'Who', category: 'Questions', meaning: 'Index finger circling around lips or chin with questioning expression.' },
  { term: 'Why', category: 'Questions', meaning: 'Hand touching forehead and dropping into Y handshape with questioning grammar.' },
]

const categories = ['All', 'Greetings', 'Everyday', 'Family', 'Emergency', 'Numbers', 'Questions']

export function DictionaryPage() {
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [activeVideoTerm, setActiveVideoTerm] = useState(/** @type {string | null} */ (null))

  const filtered = dictionaryEntries.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory
    const matchesQuery = item.term.toLowerCase().includes(query.toLowerCase()) || item.meaning.toLowerCase().includes(query.toLowerCase())
    return matchesCategory && matchesQuery
  })

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="ISLRTC OFFICIAL DICTIONARY"
        title="Indian Sign Language Visual Dictionary"
        copy="Search standard ISL signs with click-to-load video demonstrations from the Indian Sign Language Research and Training Centre (ISLRTC)."
        action={
          <a
            href={islrtcDictionaryUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] shadow-sm hover:bg-[var(--surface-sunken)]"
          >
            <span>Official ISLRTC Portal</span>
            <ExternalLink size={14} />
          </a>
        }
      />

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search signs, words, or meanings..."
            className="field !pl-10"
            aria-label="Search ISL dictionary"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by sign category">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                selectedCategory === category
                  ? 'bg-[var(--dark-panel)] text-white shadow'
                  : 'bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-sunken)]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => {
          const hasVideo = Boolean(officialSignVideos[item.term])
          const hasPractice = Boolean(signPracticePrompts[item.term])
          const isVideoOpen = activeVideoTerm === item.term

          return (
            <article
              key={item.term}
              className="flex flex-col justify-between rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition-all hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {item.category}
                    </span>
                    <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--ink)]">{item.term}</h3>
                  </div>
                  {hasVideo && (
                    <span
                      className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--coral-soft)] text-[var(--coral)]"
                      title="Official video demonstration available"
                    >
                      <Video size={16} />
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs leading-5 text-[var(--muted)]">{item.meaning}</p>

                {isVideoOpen && hasVideo && (
                  <div className="mt-4 overflow-hidden rounded-xl">
                    <OfficialSignVideo
                      term={item.term}
                      resourceUrl={getISLReference(item.term).resourceUrl}
                      sourceName={getISLReference(item.term).sourceName}
                      reviewStatus={getISLReference(item.term).educatorReviewStatus}
                    />
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
                {hasVideo && (
                  <button
                    type="button"
                    onClick={() => setActiveVideoTerm((cur) => (cur === item.term ? null : item.term))}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#991b1b] hover:underline"
                    aria-label={`${isVideoOpen ? 'Hide' : 'Watch'} video demonstration for ${item.term}`}
                  >
                    <Play size={13} fill="currentColor" />
                    <span>{isVideoOpen ? 'Close video' : 'Watch video'}</span>
                  </button>
                )}

                {hasPractice ? (
                  <Link
                    to="/app/practice"
                    className="ml-auto rounded-xl bg-[var(--lime)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--lime-bright)]"
                  >
                    Practice sign →
                  </Link>
                ) : (
                  <span className="ml-auto text-[11px] text-[var(--muted)]">Official reference</span>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="mt-12 rounded-[2rem] border border-dashed border-[var(--border)] p-12 text-center">
          <BookOpen size={36} className="mx-auto text-[var(--muted)]" />
          <h4 className="mt-4 font-display text-lg font-bold">No matching signs found</h4>
          <p className="mt-1 text-xs text-[var(--muted)]">Try adjusting your search query or selecting "All" categories.</p>
        </div>
      )}
    </div>
  )
}
