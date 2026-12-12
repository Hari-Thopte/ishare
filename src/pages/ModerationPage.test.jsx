// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ModerationPage } from './ModerationPage.jsx'

const mockAuthUser = {
  id: 'reviewer-1',
  name: 'ISL Reviewer',
  email: 'reviewer@ishare.app',
  isVerifiedReviewer: true,
  role: 'verified_reviewer',
}

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: mockAuthUser }),
}))

afterEach(cleanup)

describe('ModerationPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          contributions: [
            {
              id: 'c-1',
              term: 'Namaste',
              contributorRole: 'deaf_native_signer',
              contributorName: 'Native Signer',
              status: 'pending',
              createdAt: '2026-11-19T00:00:00.000Z',
              landmarks: Array(15).fill({}),
              consentRecord: { allowPublicTraining: true },
              notes: 'Clear hands',
            },
          ],
        }),
      }),
    )
  })

  it('renders moderation header, filters, and pending sign cards', async () => {
    render(<ModerationPage />)

    expect(screen.getByRole('heading', { name: /Sign Contribution Moderation/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /pending/i })).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Namaste' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Approve contribution for Namaste/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Reject contribution for Namaste/i })).toBeInTheDocument()
    })
  })
})
