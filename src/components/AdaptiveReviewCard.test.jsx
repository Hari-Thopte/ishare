// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { AdaptiveReviewCard } from './AdaptiveReviewCard.jsx'

describe('AdaptiveReviewCard', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders nothing when there are no mistake terms', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ terms: [], totalMistakes: 0 }),
      }),
    )

    const { container } = render(
      <MemoryRouter>
        <AdaptiveReviewCard />
      </MemoryRouter>,
    )

    expect(container.firstChild).toBeNull()
  })

  it('renders mistake terms when adaptive review data exists', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          terms: [
            { term: 'Where', count: 3 },
            { term: 'Water', count: 2 },
          ],
          totalMistakes: 5,
          recommendedDrill: ['Where', 'Water'],
        }),
      }),
    )

    render(
      <MemoryRouter>
        <AdaptiveReviewCard />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Daily Mistake Buster')).toBeInTheDocument()
    expect(screen.getByText('5 mistakes tracked')).toBeInTheDocument()
    expect(screen.getByText('Where')).toBeInTheDocument()
    expect(screen.getByText('Water')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /drill these signs/i })).toBeInTheDocument()
  })
})
