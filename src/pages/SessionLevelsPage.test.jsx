// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { SessionLevelsPage } from './SessionLevelsPage.jsx'

const levels = Array.from({ length: 100 }, (_item, index) => ({
  level: index + 1,
  tier: index < 50 ? 'Foundation' : 'Mastery',
  masteryScore: 80,
  questionCount: 4,
  contentMode: index < 50 ? 'words' : 'sentences',
  sentenceLength: index < 50 ? 0 : 3,
  studyItemCount: 3,
  challengeStyle: index < 50 ? 'Meaning recall' : 'Sentence recall',
  tierDescription: 'Keep practising.',
  xpReward: 50,
}))

describe('session level difficulty toggle', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows levels 1–50 for Easy and levels 51–100 for Hard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => ({
        ok: true,
        status: 200,
        json: async () =>
          url.includes('/levels')
            ? {
                session: {
                  id: 'greetings',
                  slug: 'everyday-greetings',
                  eyebrow: 'START HERE',
                  title: 'Everyday greetings',
                  description: 'Practise greetings.',
                  color: '#f6c453',
                },
                levels,
              }
            : {
                progress: [],
                sessionProgress: [
                  {
                    sessionId: 'greetings',
                    completedLevels: 0,
                    easyCompletedLevels: 0,
                    hardCompletedLevels: 0,
                    easyCurrentLevel: 1,
                    hardCurrentLevel: 51,
                    easyUnlockedLevel: 1,
                    hardUnlockedLevel: 51,
                    currentLevel: 1,
                    unlockedLevel: 1,
                    complete: false,
                  },
                ],
              },
      })),
    )

    render(
      <MemoryRouter initialEntries={['/app/course/everyday-greetings']}>
        <Routes>
          <Route path="/app/course/:slug" element={<SessionLevelsPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Levels 1 to 50' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Level 1, current/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Level 51/i)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Hard · Levels 51–100/i }))

    expect(screen.getByRole('heading', { name: 'Levels 51 to 100' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Level 51, current/i)).toHaveAttribute('href', '/app/lesson/everyday-greetings/51')
    expect(screen.queryByLabelText(/Level 1, current/i)).not.toBeInTheDocument()
  })
})
