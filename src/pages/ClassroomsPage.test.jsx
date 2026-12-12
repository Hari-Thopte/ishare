// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ClassroomsPage, escapeCsvCell } from './ClassroomsPage.jsx'

const mockClassrooms = [
  {
    id: 'class-1',
    name: 'Grade 3 Signers',
    teacherId: 'teacher-1',
    teacherName: 'Sunita Sharma',
    code: 'ISL-A1B2C3',
    isTeacher: true,
    studentCount: 5,
    assignedLessons: [{ slug: 'everyday-greetings', title: 'Everyday Greetings' }],
    students: [{ id: 'stu-1', name: 'Aarav', xp: 120 }],
  },
]

describe('ClassroomsPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders classroom overview and student roster', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url) => {
        if (url.includes('/api/classrooms/class-1')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ classroom: mockClassrooms[0] }),
          })
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ classrooms: mockClassrooms }),
        })
      }),
    )

    render(
      <MemoryRouter>
        <ClassroomsPage />
      </MemoryRouter>,
    )

    expect(screen.getByText(/inclusive isl learning for schools/i)).toBeInTheDocument()
    const names = await screen.findAllByText('Grade 3 Signers')
    expect(names.length).toBeGreaterThan(0)
    expect(screen.getByText(/code: isl-a1b2c3/i)).toBeInTheDocument()
  })

  it('allows joining a classroom using an invite code', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ classrooms: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ classroom: mockClassrooms[0], message: 'Joined classroom successfully!' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ classrooms: mockClassrooms }),
      })

    vi.stubGlobal('fetch', fetchMock)

    render(
      <MemoryRouter>
        <ClassroomsPage />
      </MemoryRouter>,
    )

    const codeInput = screen.getAllByPlaceholderText(/enter class code/i)[0]
    fireEvent.change(codeInput, { target: { value: 'ISL-A1B2C3' } })

    const joinBtn = screen.getAllByRole('button', { name: /join class/i })[0]
    fireEvent.click(joinBtn)

    expect(await screen.findByText(/joined classroom successfully!/i)).toBeInTheDocument()
  })

  it('escapes CSV cells beginning with formula trigger characters', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1")
    expect(escapeCsvCell('+SUM(A1:A10)')).toBe("'+SUM(A1:A10)")
    expect(escapeCsvCell('-5')).toBe("'-5")
    expect(escapeCsvCell('@SUM(1,2)')).toBe("'@SUM(1,2)")
    expect(escapeCsvCell('\tcmd')).toBe("'\tcmd")
    expect(escapeCsvCell('\rcmd')).toBe("'\rcmd")
    expect(escapeCsvCell('Normal Student')).toBe('Normal Student')
    expect(escapeCsvCell(120)).toBe('120')
    expect(escapeCsvCell(null)).toBe('')
  })
})
