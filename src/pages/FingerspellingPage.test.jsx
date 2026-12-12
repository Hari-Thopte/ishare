// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { FingerspellingPage } from './FingerspellingPage.jsx'

describe('FingerspellingPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders alphabet by default with 2-handed ISL details', () => {
    render(
      <MemoryRouter>
        <FingerspellingPage />
      </MemoryRouter>,
    )

    expect(screen.getByText(/spell words and names in sign/i)).toBeInTheDocument()
    expect(screen.getByText('Letter A')).toBeInTheDocument()
    expect(screen.getByText(/right index touches left thumb tip/i)).toBeInTheDocument()
  })

  it('switches to numbers tab and displays numeral cues', () => {
    render(
      <MemoryRouter>
        <FingerspellingPage />
      </MemoryRouter>,
    )

    const numbersTab = screen.getByRole('button', { name: /^numbers/i })
    fireEvent.click(numbersTab)

    expect(screen.getByText('One', { exact: true })).toBeInTheDocument()
    expect(screen.getByText('Index finger pointing straight up')).toBeInTheDocument()
  })

  it('allows interactive name spelling practice', () => {
    render(
      <MemoryRouter>
        <FingerspellingPage />
      </MemoryRouter>,
    )

    const spellerTab = screen.getByRole('button', { name: /^name speller/i })
    fireEvent.click(spellerTab)

    const input = screen.getByPlaceholderText(/type a name/i)
    fireEvent.change(input, { target: { value: 'ISL' } })

    expect(screen.getByText('Letter 1 of 3')).toBeInTheDocument()
    expect(screen.getByText('Letter I')).toBeInTheDocument()

    const nextBtn = screen.getByRole('button', { name: /next letter/i })
    fireEvent.click(nextBtn)

    expect(screen.getByText('Letter 2 of 3')).toBeInTheDocument()
    expect(screen.getByText('Letter S')).toBeInTheDocument()
  })
})
