// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { OnboardingCoach } from './OnboardingCoach.jsx'

describe('OnboardingCoach', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(cleanup)

  it('renders 3D signer onboarding tips and persists dismissal', () => {
    render(<OnboardingCoach mode="3d" />)
    expect(screen.getByRole('region', { name: '3D signer guide' })).toBeInTheDocument()
    expect(screen.getByText('Orbit and zoom')).toBeInTheDocument()
    expect(screen.getByText('Mirror view')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss 3D signer guide' }))
    expect(window.localStorage.getItem('ishare_onboarding_3d_v1')).toBe('dismissed')
    expect(screen.getByRole('button', { name: '3D signer guide' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '3D signer guide' }))
    expect(screen.getByRole('region', { name: '3D signer guide' })).toBeInTheDocument()
  })

  it('renders camera coaching tips', () => {
    render(<OnboardingCoach mode="camera" />)
    expect(screen.getByRole('region', { name: 'Camera coaching guide' })).toBeInTheDocument()
    expect(screen.getByText('Frame upper body')).toBeInTheDocument()
    expect(screen.getByText('Use front light')).toBeInTheDocument()
  })
})
