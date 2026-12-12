// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { DictionaryPage } from './DictionaryPage.jsx'

afterEach(cleanup)

describe('DictionaryPage', () => {
  it('renders dictionary title, search input, and category tabs', () => {
    render(
      <BrowserRouter>
        <DictionaryPage />
      </BrowserRouter>,
    )

    expect(screen.getByRole('heading', { name: /Visual Dictionary/i })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Search signs, words, or meanings/i)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Greetings/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Emergency/i })).toBeInTheDocument()
  })

  it('filters dictionary entries based on search query', () => {
    render(
      <BrowserRouter>
        <DictionaryPage />
      </BrowserRouter>,
    )

    const searchInput = screen.getByPlaceholderText(/Search signs, words, or meanings/i)
    fireEvent.change(searchInput, { target: { value: 'Water' } })

    expect(screen.getByRole('heading', { name: 'Water' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Namaste' })).not.toBeInTheDocument()
  })

  it('filters entries when a category tab is clicked', () => {
    render(
      <BrowserRouter>
        <DictionaryPage />
      </BrowserRouter>,
    )

    const emergencyTab = screen.getByRole('tab', { name: 'Emergency' })
    fireEvent.click(emergencyTab)

    expect(screen.getByRole('heading', { name: 'Help' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Doctor' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Hello' })).not.toBeInTheDocument()
  })
})
