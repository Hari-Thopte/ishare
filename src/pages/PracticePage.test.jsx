// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { SHORTCUTS_STORAGE_KEY } from '../lib/shortcuts.js'
import { PracticePage } from './PracticePage.jsx'

describe('practice page and unlock gate', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('shows progress toward any five completed Easy or Hard levels when locked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          unlocked: false,
          requiredLevel: 5,
          completedLevels: 2,
          remainingLevels: 3,
          recommendedSlug: 'everyday-needs',
        }),
      }),
    )

    render(
      <MemoryRouter>
        <PracticePage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Complete any 5 levels first.' })).toBeInTheDocument()
    expect(screen.getByText('2/5 levels complete')).toBeInTheDocument()
    expect(screen.getByText(/different courses or finish five Hard levels/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /continue learning/i })).toHaveAttribute('href', '/app/course/everyday-needs')
    expect(screen.queryByRole('button', { name: /start camera/i })).not.toBeInTheDocument()
  })

  it('shows error state when practice access check fails and supports retry', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Auth expired'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          unlocked: false,
          requiredLevel: 5,
          completedLevels: 1,
          remainingLevels: 4,
          recommendedSlug: 'everyday-greetings',
        }),
      })

    vi.stubGlobal('fetch', fetchMock)

    render(
      <MemoryRouter>
        <PracticePage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Auth expired')).toBeInTheDocument()
    const retryBtn = screen.getByRole('button', { name: /try again/i })
    expect(retryBtn).toBeInTheDocument()

    fireEvent.click(retryBtn)
    expect(await screen.findByRole('heading', { name: 'Complete any 5 levels first.' })).toBeInTheDocument()
  })

  it('renders recognition coach controls when unlocked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          unlocked: true,
          completedLevels: 6,
        }),
      }),
    )

    render(
      <MemoryRouter>
        <PracticePage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/read the meaning\. sign the answer\./i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start camera/i })).toBeInTheDocument()
    expect(screen.getByText(/camera is off/i)).toBeInTheDocument()
  })

  it('supports C and M single-character shortcuts and respects the off switch', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          unlocked: true,
          completedLevels: 6,
        }),
      }),
    )

    render(
      <MemoryRouter>
        <PracticePage />
      </MemoryRouter>,
    )

    await screen.findByText(/read the meaning\. sign the answer\./i)
    const mirrorCheckbox = screen.getByLabelText(/mirror preview/i)
    expect(mirrorCheckbox).toBeChecked()

    // Press 'm' to toggle mirror off
    fireEvent.keyDown(window, { key: 'm' })
    expect(mirrorCheckbox).not.toBeChecked()

    // Press 'm' to toggle mirror back on
    fireEvent.keyDown(window, { key: 'M' })
    expect(mirrorCheckbox).toBeChecked()

    // Now turn shortcuts off via storage switch
    localStorage.setItem(SHORTCUTS_STORAGE_KEY, 'false')

    // Pressing 'm' should now have no effect
    fireEvent.keyDown(window, { key: 'm' })
    expect(mirrorCheckbox).toBeChecked()
  })
})
