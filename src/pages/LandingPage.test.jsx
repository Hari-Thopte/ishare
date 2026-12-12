// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../context/LanguageContext.jsx'
import { ThemeProvider } from '../context/ThemeContext.jsx'
import { LandingPage } from './LandingPage.jsx'

vi.mock('../components/SignAvatar3D.jsx', () => ({
  SignAvatar3D: () => <div data-testid="sign-avatar" />,
}))

describe('landing page panels', () => {
  it('uses the animation as panel 1 and keeps the learning headline in panel 2', () => {
    const { container } = render(
      <MemoryRouter>
        <ThemeProvider>
          <LanguageProvider>
            <LandingPage />
          </LanguageProvider>
        </ThemeProvider>
      </MemoryRouter>,
    )

    const panels = /** @type {NodeListOf<HTMLElement>} */ (container.querySelectorAll('.landing-panel'))
    expect(panels).toHaveLength(4)
    expect(panels[0]).toHaveClass('landing-logo-panel')
    expect(within(panels[0]).getByRole('img', { name: 'Ishare' })).toHaveClass('animated-logo--panel')
    expect(within(panels[0]).getByRole('link', { name: /Continue to Ishare/i })).toHaveAttribute('href', '#start')

    expect(panels[1]).toHaveAttribute('id', 'start')
    expect(within(panels[1]).getByRole('heading', { name: /Learn with.*your hands/i })).toBeInTheDocument()
    expect(panels[1].querySelector('.animated-logo')).not.toBeInTheDocument()
  })
})
