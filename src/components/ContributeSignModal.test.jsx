// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContributeSignModal } from './ContributeSignModal.jsx'

describe('ContributeSignModal', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders nothing when closed', () => {
    const { container } = render(<ContributeSignModal open={false} onClose={() => {}} />)
    expect(container.firstChild).toBeNull()
  })

  it('submits contribution when consent is given', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        contribution: { id: 'c-1', term: 'Hello', status: 'pending' },
        message: 'Contribution submitted for educator review.',
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const sampleFrames = Array.from({ length: 5 }, (_, i) => ({
      frame: i,
      timestamp: i * 33,
      hands: [{ label: 'Right', landmarks: [{ x: 0.5, y: 0.5, z: 0 }] }],
    }))

    render(<ContributeSignModal open={true} onClose={() => {}} targetTerm="Hello" recordedFrames={sampleFrames} />)

    expect(screen.getByRole('heading', { name: /contribute an isl sign/i })).toBeInTheDocument()

    const consentCheck = screen.getByRole('checkbox')
    fireEvent.click(consentCheck)

    const submitBtn = screen.getByRole('button', { name: /submit for review/i })
    fireEvent.click(submitBtn)

    expect(await screen.findByRole('heading', { name: /contribution submitted/i })).toBeInTheDocument()
    expect(screen.getByText(/queued for review; it is not approved or published as educator-verified/i)).toBeInTheDocument()
  })

  it('rejects submission when fewer than 5 frames are provided', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    render(<ContributeSignModal open={true} onClose={() => {}} targetTerm="Hello" recordedFrames={[]} />)

    const consentCheck = screen.getByRole('checkbox')
    fireEvent.click(consentCheck)

    const submitBtn = screen.getByRole('button', { name: /submit for review/i })
    fireEvent.click(submitBtn)

    expect(await screen.findByText(/please record at least 5 landmark frames/i)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
