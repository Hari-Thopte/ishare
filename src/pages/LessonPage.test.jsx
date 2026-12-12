// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LessonPage } from './LessonPage.jsx'

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 'test-user', name: 'Learner' },
    refreshUser: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('../components/OfficialSignVideo.jsx', () => ({
  OfficialSignVideo: ({ term, reviewer }) => (
    <div data-testid="official-video">
      {term} video{reviewer ? ` reviewed by ${reviewer.name}` : ''}
    </div>
  ),
}))

vi.mock('../components/SignVisual.jsx', () => ({
  SignVisual: ({ term }) => <div data-testid="sign-visual">{term} visual</div>,
}))

vi.mock('../components/SignSequenceVisual.jsx', () => ({
  SignSequenceVisual: ({ term }) => <div data-testid="sign-sequence-visual">{term} sequence</div>,
}))

const mockLesson = {
  id: 'everyday-greetings',
  sessionId: 'everyday-greetings',
  slug: 'everyday-greetings',
  title: 'Everyday Greetings',
  eyebrow: 'LEVEL 1',
  challengeLevel: 1,
  tier: 'easy',
  challengeStyle: 'recognition',
  color: '#f6c453',
  masteryScore: 75,
  xpReward: 30,
  contentMode: 'words',
  words: [
    {
      term: 'Hello',
      hindi: 'नमस्ते',
      context: 'Opening greeting',
      resourceUrl: 'https://youtube.com/watch?v=hello',
      sourceName: 'ISLRTC',
      educatorReviewStatus: 'pending',
    },
    {
      term: 'Thank you',
      hindi: 'धन्यवाद',
      context: 'Expressing gratitude',
      resourceUrl: 'https://youtube.com/watch?v=thanks',
      sourceName: 'ISLRTC',
      educatorReviewStatus: 'approved',
      reviewer: { name: 'Dr. Anita Sharma', verified: true, reviewedAt: '2026-03-15' },
    },
  ],
  quiz: [
    {
      type: 'sign-recognition',
      promptTerm: 'Hello',
      question: 'Which sign matches this greeting?',
      options: ['Hello', 'Thank you', 'Goodbye'],
      answer: 0,
      timeLimitSeconds: 30,
      showVisualCue: true,
    },
    {
      type: 'sign-recognition',
      promptTerm: 'Thank you',
      question: 'Which sign matches this expression?',
      options: ['Hello', 'Thank you', 'Goodbye'],
      answer: 1,
      timeLimitSeconds: 30,
      showVisualCue: true,
    },
  ],
}

describe('LessonPage', () => {
  beforeEach(() => {
    localStorage.clear()
    window.scrollTo = vi.fn()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders loading state initially and then shows lesson vocabulary', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ lesson: mockLesson }),
      }),
    )

    render(
      <MemoryRouter initialEntries={['/app/lesson/everyday-greetings/1']}>
        <Routes>
          <Route path="/app/lesson/:slug/:level" element={<LessonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText(/preparing your lesson/i)).toBeInTheDocument()

    const headings = await screen.findAllByRole('heading', { name: /Hello/i })
    expect(headings.length).toBeGreaterThan(0)
    expect(screen.getByText('नमस्ते')).toBeInTheDocument()
    expect(screen.getByTestId('sign-visual')).toBeInTheDocument()

    // Stepping to next sign verifies reviewer data is passed through
    fireEvent.click(screen.getByRole('button', { name: /next sign/i }))
    expect(await screen.findByRole('heading', { name: /Thank you/i })).toBeInTheDocument()
    expect(screen.getByText(/reviewed by Dr\. Anita Sharma/i)).toBeInTheDocument()
  })

  it('handles API fetch error with retry capability', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network disconnected'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ lesson: mockLesson }),
      })

    vi.stubGlobal('fetch', fetchMock)

    render(
      <MemoryRouter initialEntries={['/app/lesson/everyday-greetings/1']}>
        <Routes>
          <Route path="/app/lesson/:slug/:level" element={<LessonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Network disconnected')).toBeInTheDocument()
    const retryBtn = screen.getByRole('button', { name: /try again/i })
    expect(retryBtn).toBeInTheDocument()

    fireEvent.click(retryBtn)
    const headings = await screen.findAllByRole('heading', { name: /Hello/i })
    expect(headings.length).toBeGreaterThan(0)
  })

  it('steps through vocabulary learning and progresses into the quiz and result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url, opts) => {
        if (opts?.method === 'PUT') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              progress: {
                lessonId: 'everyday-greetings:level:1',
                score: 100,
                completed: true,
                attempts: 1,
              },
            }),
          })
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ lesson: mockLesson }),
        })
      }),
    )

    render(
      <MemoryRouter initialEntries={['/app/lesson/everyday-greetings/1']}>
        <Routes>
          <Route path="/app/lesson/:slug/:level" element={<LessonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const initialHeadings = await screen.findAllByRole('heading', { name: /Hello/i })
    expect(initialHeadings.length).toBeGreaterThan(0)

    // Move to next word
    const nextWordBtns = screen.getAllByRole('button', { name: /next sign/i })
    fireEvent.click(nextWordBtns[0])

    const secondHeadings = await screen.findAllByRole('heading', { name: /Thank you/i })
    expect(secondHeadings.length).toBeGreaterThan(0)

    // Move to quiz
    const quizStartBtns = screen.getAllByRole('button', { name: /start mastery check/i })
    fireEvent.click(quizStartBtns[0])

    // Quiz Question 1
    expect(await screen.findByText('Which sign matches this greeting?')).toBeInTheDocument()
    const option0 = screen.getAllByRole('button', { name: /Hello/i })[0]
    fireEvent.click(option0)

    const checkBtn = screen.getAllByRole('button', { name: /check answer/i })[0]
    fireEvent.click(checkBtn)

    expect(await screen.findByText(/correct/i)).toBeInTheDocument()
    const nextQBtn = screen.getAllByRole('button', { name: /next sign/i })[0]
    fireEvent.click(nextQBtn)

    // Quiz Question 2
    expect(await screen.findByText('Which sign matches this expression?')).toBeInTheDocument()
    const option1 = screen.getAllByRole('button', { name: /Thank you/i })[0]
    fireEvent.click(option1)

    const checkBtn2 = screen.getAllByRole('button', { name: /check answer/i })[0]
    fireEvent.click(checkBtn2)

    const finishBtn = screen.getAllByRole('button', { name: /see my result/i })[0]
    fireEvent.click(finishBtn)

    // Result screen
    expect(await screen.findByText(/you scored 100%/i)).toBeInTheDocument()
    expect(screen.getByText(/mastery unlocked/i)).toBeInTheDocument()
  })
})
