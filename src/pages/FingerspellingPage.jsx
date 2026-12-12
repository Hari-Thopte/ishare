import { ArrowLeft, ArrowRight, Type } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.jsx'
import { islAlphabet, islNumbers } from '../data/islAlphabet.js'

export function FingerspellingPage() {
  const [tab, setTab] = useState('alphabet') // 'alphabet' | 'numbers' | 'speller'
  const [selectedChar, setSelectedChar] = useState(islAlphabet[0])
  const [nameInput, setNameInput] = useState('')
  const [activeSpellIndex, setActiveSpellIndex] = useState(0)

  const items = tab === 'alphabet' ? islAlphabet : islNumbers
  const spelledChars = /** @type {typeof islAlphabet} */ (
    nameInput
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .split('')
      .map((c) => islAlphabet.find((entry) => entry.char === c))
      .filter(Boolean)
  )

  return (
    <div className="page-wrap">
      <div className="mb-6 flex items-center justify-between">
        <Link to="/app" className="flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)]">
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <span className="rounded-full bg-[var(--purple)]/20 px-3 py-1 text-xs font-bold text-[var(--purple-dark,inherit)]">
          2-Handed ISL Standard
        </span>
      </div>

      <PageHeader
        eyebrow="ISL FINGERSPELLING & NUMBERS"
        title="Spell words and names in sign"
        copy="Indian Sign Language uses a standardized two-handed manual alphabet. Master fingerspelling to communicate names, places, and unfamiliar vocabulary."
      />

      <div className="mt-8 flex gap-3 border-b border-black/10 pb-4">
        {[
          { id: 'alphabet', label: 'Alphabet (A–Z)' },
          { id: 'numbers', label: 'Numbers (0–10)' },
          { id: 'speller', label: 'Name Speller Practice' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id)
              if (t.id === 'alphabet') setSelectedChar(islAlphabet[0])
              if (t.id === 'numbers') setSelectedChar(islNumbers[1])
            }}
            className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              tab === t.id ? 'bg-[var(--dark-panel)] text-white shadow-sm' : 'bg-black/5 text-[var(--muted)] hover:bg-black/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'speller' ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-7">
            {items.map((item) => {
              const active = selectedChar.char === item.char
              return (
                <button
                  key={item.char}
                  onClick={() => setSelectedChar(item)}
                  className={`flex flex-col items-center justify-center rounded-2xl p-4 transition ${
                    active ? 'bg-[var(--coral)] text-white shadow-md' : 'bg-white hover:bg-black/5 shadow-xs border border-black/5'
                  }`}
                >
                  <span className="font-display text-3xl font-bold">{item.char}</span>
                  <span className={`mt-1 text-[10px] font-bold ${active ? 'text-white/80' : 'text-[var(--muted)]'}`}>{item.hands}</span>
                </button>
              )
            })}
          </div>

          <div className="rounded-[2.5rem] bg-white p-7 shadow-lg border border-black/5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[var(--yellow)] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                {selectedChar.hands}
              </span>
              {selectedChar.category && <span className="text-xs font-semibold text-[var(--muted)]">{selectedChar.category}</span>}
            </div>

            <div className="my-8 text-center">
              <h2 className="font-display text-8xl font-black text-[var(--coral)]">{selectedChar.char}</h2>
              <p className="mt-2 font-display text-2xl font-bold">{selectedChar.name}</p>
            </div>

            <div className="rounded-2xl bg-black/[.03] p-5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Quick Cue</p>
              <p className="mt-1 text-sm font-semibold">{selectedChar.hint}</p>
            </div>

            <div className="mt-4 rounded-2xl bg-black/[.03] p-5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">How to Sign</p>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{selectedChar.description}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 rounded-[2.5rem] bg-white p-8 shadow-lg border border-black/5">
          <div className="max-w-xl">
            <h3 className="font-display text-2xl font-bold">Interactive Name & Word Speller</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Type your name, hometown, or any word to see the step-by-step ISL fingerspelling sequence:
            </p>
            <div className="mt-4 flex gap-3">
              <input
                className="field flex-1 text-lg font-bold uppercase tracking-widest"
                placeholder="TYPE A NAME (E.G. HARSHIKA)"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value)
                  setActiveSpellIndex(0)
                }}
              />
            </div>
          </div>

          {spelledChars.length > 0 ? (
            <div className="mt-8">
              <div className="flex flex-wrap gap-2">
                {spelledChars.map((charItem, index) => {
                  const current = index === activeSpellIndex
                  const completed = index < activeSpellIndex
                  return (
                    <button
                      key={index}
                      onClick={() => setActiveSpellIndex(index)}
                      className={`grid h-14 w-14 place-items-center rounded-2xl font-display text-2xl font-bold transition ${
                        current
                          ? 'bg-[var(--coral)] text-white shadow-md scale-105'
                          : completed
                            ? 'bg-[var(--lime)] text-[var(--ink)]'
                            : 'bg-black/5 text-[var(--muted)] hover:bg-black/10'
                      }`}
                    >
                      {charItem.char}
                    </button>
                  )
                })}
              </div>

              {spelledChars[activeSpellIndex] && (
                <div className="mt-8 max-w-lg rounded-2xl bg-[var(--paper)] p-6">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]">
                    Letter {activeSpellIndex + 1} of {spelledChars.length}
                  </span>
                  <div className="mt-2 flex items-baseline gap-4">
                    <span className="font-display text-5xl font-black text-[var(--coral)]">{spelledChars[activeSpellIndex].char}</span>
                    <div>
                      <h4 className="font-display text-xl font-bold">{spelledChars[activeSpellIndex].name}</h4>
                      <p className="text-xs font-semibold text-[var(--muted)]">{spelledChars[activeSpellIndex].hint}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-[var(--muted)]">{spelledChars[activeSpellIndex].description}</p>

                  <div className="mt-6 flex justify-between">
                    <button
                      disabled={activeSpellIndex === 0}
                      onClick={() => setActiveSpellIndex((i) => Math.max(0, i - 1))}
                      className="button button-ghost text-xs"
                    >
                      Previous letter
                    </button>
                    <button
                      disabled={activeSpellIndex >= spelledChars.length - 1}
                      onClick={() => setActiveSpellIndex((i) => Math.min(spelledChars.length - 1, i + 1))}
                      className="button button-dark text-xs"
                    >
                      Next letter <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="my-12 rounded-2xl border border-dashed border-black/15 p-8 text-center">
              <Type size={32} className="mx-auto text-[var(--muted)]" />
              <p className="mt-3 text-sm font-semibold text-[var(--muted)]">Enter a name above to begin practice.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
