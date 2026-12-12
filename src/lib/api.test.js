import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('API client', () => {
  it('returns JSON and includes credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: 'Asha' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(api('/me')).resolves.toEqual({ name: 'Asha' })
    expect(fetchMock).toHaveBeenCalledWith('/api/me', expect.objectContaining({ credentials: 'include' }))
  })

  it('rotates the session once and retries the original request after a 401', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ lessons: 6 }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(api('/lessons')).resolves.toEqual({ lessons: 6 })
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/lessons', '/api/auth/refresh', '/api/lessons'])
  })

  it('does not recursively refresh authentication failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Invalid credentials.' }), { status: 401 })))

    await expect(api('/auth/login', { method: 'POST', body: '{}' })).rejects.toThrow('Invalid credentials.')
  })

  it('handles successful empty responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))

    await expect(api('/auth/logout', { method: 'POST' })).resolves.toEqual({})
  })
})
