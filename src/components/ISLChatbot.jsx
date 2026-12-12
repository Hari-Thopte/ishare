import { Bot, ExternalLink, MessageCircle, Send, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { answerIslQuestion, islQuickPrompts } from '../lib/islAssistant.js'

/** @typedef {{ id: number, role: 'assistant' | 'user', answer: string, suggestions?: string[], action?: { label: string, to: string }, refused?: boolean }} ChatMessage */

const welcomeMessage = /** @type {ChatMessage} */ ({
  id: 0,
  role: 'assistant',
  answer: 'Namaste! I can help with Indian Sign Language lessons, conversation practice, and doubts about signs or the practice coach.',
  suggestions: islQuickPrompts,
})

export function ISLChatbot() {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState(/** @type {ChatMessage[]} */ ([welcomeMessage]))
  const triggerRef = useRef(/** @type {HTMLButtonElement | null} */ (null))
  const inputRef = useRef(/** @type {HTMLTextAreaElement | null} */ (null))
  const logRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const nextMessageIdRef = useRef(1)

  const closeChat = useCallback(() => {
    setOpen(false)
    requestAnimationFrame(() => triggerRef.current?.focus())
  }, [])

  useEffect(() => {
    if (!open) return undefined
    inputRef.current?.focus()
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeChat()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [closeChat, open])

  useEffect(() => {
    const log = logRef.current
    if (!open || !log) return
    if (typeof log.scrollTo === 'function') log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' })
    else log.scrollTop = log.scrollHeight
  }, [messages, open])

  /** @param {string} question */
  const ask = (question) => {
    const text = question.trim()
    if (!text) return
    const response = answerIslQuestion(text)
    const messageId = nextMessageIdRef.current
    nextMessageIdRef.current += 2
    setMessages((current) => [
      ...current,
      { id: messageId, role: 'user', answer: text },
      { id: messageId + 1, role: 'assistant', ...response },
    ])
    setDraft('')
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const submit = (event) => {
    event.preventDefault()
    ask(draft)
  }

  if (!open) {
    return (
      <button
        ref={triggerRef}
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-full bg-[var(--dark-panel)] px-5 py-4 text-sm font-bold text-white shadow-2xl transition hover:-translate-y-1"
        aria-label="Open ISL assistant"
      >
        <MessageCircle size={20} /> Ask ISL Guide
      </button>
    )
  }

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="isl-chat-title"
      className="fixed inset-x-3 bottom-3 z-[70] flex max-h-[min(680px,calc(100vh-1.5rem))] flex-col overflow-hidden rounded-[1.75rem] border border-black/10 bg-[var(--surface)] shadow-2xl sm:left-auto sm:right-5 sm:w-[390px]"
    >
      <header className="flex items-center gap-3 bg-[var(--dark-panel)] px-5 py-4 text-white">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--lime)] text-[var(--ink)]">
          <Bot size={21} />
        </div>
        <div className="min-w-0">
          <h2 id="isl-chat-title" className="font-display text-lg font-bold">
            Ishare ISL Guide
          </h2>
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.1em] text-white/55">
            <ShieldCheck size={12} /> Indian Sign Language only
          </p>
        </div>
        <button onClick={closeChat} className="ml-auto rounded-full p-2 hover:bg-white/10" aria-label="Close ISL assistant">
          <X size={20} />
        </button>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="ISL assistant conversation"
        className="flex-1 space-y-4 overflow-y-auto p-4"
      >
        {messages.map((message) => (
          <article key={message.id} className={message.role === 'user' ? 'ml-10' : 'mr-5'}>
            <div
              className={`rounded-2xl px-4 py-3 text-sm leading-6 ${
                message.role === 'user' ? 'rounded-br-md bg-[var(--blue)] text-[var(--ink)]' : 'rounded-bl-md bg-white shadow-sm'
              }`}
            >
              <p className="whitespace-pre-line">{message.answer}</p>
              {message.action && (
                <Link
                  to={message.action.to}
                  onClick={closeChat}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--green)] underline decoration-2 underline-offset-4"
                >
                  {message.action.label} <ExternalLink size={13} />
                </Link>
              )}
            </div>
            {message.role === 'assistant' && (message.suggestions?.length ?? 0) > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {message.suggestions?.slice(0, 4).map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => ask(suggestion)}
                    className="rounded-full border border-black/10 bg-white px-3 py-2 text-left text-[11px] font-semibold leading-4 text-[var(--muted)] hover:border-[var(--green)] hover:text-[var(--ink)]"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>

      <form onSubmit={submit} className="border-t border-black/8 bg-white p-3">
        <label htmlFor="isl-chat-question" className="sr-only">
          Ask an Indian Sign Language question
        </label>
        <div className="flex items-end gap-2 rounded-2xl bg-[var(--paper)] p-2">
          <textarea
            ref={inputRef}
            id="isl-chat-question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                ask(draft)
              }
            }}
            rows={2}
            maxLength={300}
            placeholder="Ask an ISL doubt…"
            className="min-h-12 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-black/35"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--dark-panel)] text-white disabled:opacity-35"
            aria-label="Send ISL question"
          >
            <Send size={17} />
          </button>
        </div>
        <p className="mt-2 flex items-center justify-center gap-1 text-[10px] text-[var(--muted)]">
          <Sparkles size={11} /> Course-grounded guidance · no camera or chat upload
        </p>
      </form>
    </section>
  )
}
