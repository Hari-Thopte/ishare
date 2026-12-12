// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ErrorState, PageLoader } from './AsyncState.jsx'
import { ISLChatbot } from './ISLChatbot.jsx'
import { AnimatedLogo } from './Logo.jsx'
import { OfficialSignVideo } from './OfficialSignVideo.jsx'
import { SignVisual } from './SignVisual.jsx'
import { SignSequenceVisual } from './SignSequenceVisual.jsx'

describe('shared interface states', () => {
  afterEach(() => {
    cleanup()
  })
  it('uses the supplied animated logo with a WebM source and MP4 fallback', () => {
    const { container } = render(<AnimatedLogo variant="panel" />)
    const logo = screen.getByRole('img', { name: 'Ishare' })
    const video = /** @type {HTMLVideoElement} */ (container.querySelector('video'))

    expect(logo).toHaveClass('animated-logo--panel')
    expect(video).toHaveAttribute('autoplay')
    expect(video).toHaveAttribute('playsinline')
    expect(video).toHaveAttribute('width', '1440')
    expect(video).toHaveAttribute('height', '1440')
    expect(video).not.toHaveAttribute('controls')
    expect(video.muted).toBe(true)
    expect(video.defaultPlaybackRate).toBe(1.5)
    expect(video.playbackRate).toBe(1.5)
    expect(video.querySelectorAll('source')).toHaveLength(2)
    expect(video.querySelector('source[type="video/webm"]')).toHaveAttribute('src', '/brand/ishare-logo.webm')
    expect(video.querySelector('source[type="video/mp4"]')).toHaveAttribute('src', '/brand/ishare-logo.mp4')
  })

  it('announces loading and error states', () => {
    const { rerender } = render(<PageLoader label="Loading lessons…" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading lessons')
    rerender(<ErrorState message="Network unavailable" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Network unavailable')
  })

  it('loads an official video only after user interaction', () => {
    render(
      <OfficialSignVideo
        term="Hello"
        resourceUrl="https://www.youtube.com/watch?v=5vHmvYA8Z6Q"
        sourceName="ISLRTC"
        reviewStatus="pending"
      />,
    )
    expect(screen.queryByTitle(/official ISLRTC demonstration/i)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /play official hello video/i }))
    expect(screen.getByTitle(/official ISLRTC demonstration/i)).toHaveAttribute('src', expect.stringContaining('youtube-nocookie.com'))
    expect(screen.getByTitle(/official ISLRTC demonstration/i)).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
    expect(screen.getByRole('link', { name: /open on youtube/i })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=5vHmvYA8Z6Q')
  })

  it('fails closed on educator approval badge unless a named, verified reviewer with date is present', () => {
    // String status alone without reviewer fails closed to pending badge
    const { rerender } = render(
      <OfficialSignVideo
        term="Hello"
        resourceUrl="https://www.youtube.com/watch?v=5vHmvYA8Z6Q"
        sourceName="ISLRTC"
        reviewStatus="approved"
      />,
    )
    expect(screen.getByText(/educator review pending/i)).toBeInTheDocument()
    expect(screen.queryByText(/educator approved/i)).not.toBeInTheDocument()

    // Unverified reviewer fails closed
    rerender(
      <OfficialSignVideo
        term="Hello"
        resourceUrl="https://www.youtube.com/watch?v=5vHmvYA8Z6Q"
        sourceName="ISLRTC"
        reviewStatus="approved"
        reviewer={{ name: 'Signer', verified: false, reviewedAt: '2026-01-01' }}
      />,
    )
    expect(screen.getByText(/educator review pending/i)).toBeInTheDocument()

    // Missing review date fails closed
    rerender(
      <OfficialSignVideo
        term="Hello"
        resourceUrl="https://www.youtube.com/watch?v=5vHmvYA8Z6Q"
        sourceName="ISLRTC"
        reviewStatus="approved"
        reviewer={{ name: 'Dr. Educator', verified: true, reviewedAt: null }}
      />,
    )
    expect(screen.getByText(/educator review pending/i)).toBeInTheDocument()

    // Full verified reviewer evidence shows Educator Approved badge
    rerender(
      <OfficialSignVideo
        term="Hello"
        resourceUrl="https://www.youtube.com/watch?v=5vHmvYA8Z6Q"
        sourceName="ISLRTC"
        reviewStatus="approved"
        reviewer={{ name: 'Dr. Educator', verified: true, reviewedAt: '2026-03-10' }}
      />,
    )
    expect(screen.getByText(/✓ educator approved/i)).toBeInTheDocument()
  })

  it('renders the full-body signer instead of an emoji cue', () => {
    const { container } = render(<SignVisual term="Hello" />)

    expect(screen.getByRole('group', { name: /Hello: Open palm beside the face/i })).toBeInTheDocument()
    expect(screen.getByText('Rigged 3D signer simulation')).toBeInTheDocument()
    expect(container.querySelector('.sign-avatar-3d')).toBeInTheDocument()
    expect(container).toHaveTextContent('HAND FOCUS')
    expect(container).toHaveTextContent('FADED START · SOLID END')
    expect(container).not.toHaveTextContent('🤟')
  })
  it('shows the ordered 3D sign actions for a sentence', () => {
    vi.useFakeTimers()
    const { container } = render(
      <SignSequenceVisual sentence="Hello, and good morning!" signs={['Hello', 'Good morning']} stepSeconds={0.9} />,
    )

    expect(screen.getByRole('group', { name: /sentence sequence for: Hello, and good morning/i })).toBeInTheDocument()
    expect(screen.getByText('1. Hello')).toBeInTheDocument()
    expect(screen.getByText('2. Good morning')).toBeInTheDocument()
    expect(screen.getByText(/sequence repeats automatically/i)).toBeInTheDocument()
    const mountedAvatar = container.querySelector('.sign-avatar-3d')
    act(() => vi.advanceTimersByTime(900))
    expect(container.querySelector('.sign-avatar-3d')).toBe(mountedAvatar)
    vi.useRealTimers()
  })
  it('reserves a compact avatar stage for sentence quizzes', () => {
    const { container } = render(<SignSequenceVisual sentence="Hello, how are you?" signs={['Hello', 'You', 'How']} compact />)

    expect(container.querySelector('.sign-sequence-visual--compact')).toBeInTheDocument()
    expect(container.querySelector('.sign-sequence-visual--compact .sign-avatar-3d')).toBeInTheDocument()
  })
  it('opens the ISL-only assistant and declines unrelated questions', () => {
    render(
      <MemoryRouter>
        <ISLChatbot />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /open ISL assistant/i }))
    expect(screen.getByRole('dialog', { name: 'Ishare ISL Guide' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/ask an Indian Sign Language question/i), { target: { value: 'Tell me about cricket' } })
    fireEvent.click(screen.getByRole('button', { name: /send ISL question/i }))
    expect(screen.getByRole('log')).toHaveTextContent('I can help only with Indian Sign Language')
  })
})
