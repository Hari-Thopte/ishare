import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMailer } from './mailer.js'
import { initServerMonitoring } from './observability.js'
import { createRateLimitBackend } from './rateLimitStore.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('production adapters', () => {
  it('keeps email delivery disabled until credentials are configured', async () => {
    const mailer = createMailer()

    expect(mailer.configured).toBe(false)
    await expect(mailer.send({ to: 'learner@example.com', subject: 'Welcome', html: '<p>Hello</p>' })).resolves.toEqual({
      delivered: false,
    })
  })

  it('sends a correctly scoped request through the email provider', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    vi.stubGlobal('fetch', fetchMock)
    const mailer = createMailer({ apiKey: 'test-key', from: 'Ishare <hello@ishare.app>' })

    await expect(mailer.send({ to: 'learner@example.com', subject: 'Verify email', html: '<p>Verify</p>' })).resolves.toEqual({
      delivered: true,
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          from: 'Ishare <hello@ishare.app>',
          to: ['learner@example.com'],
          subject: 'Verify email',
          html: '<p>Verify</p>',
        }),
      }),
    )
  })

  it('surfaces email provider failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
    const mailer = createMailer({ apiKey: 'test-key' })

    await expect(mailer.send({ to: 'learner@example.com', subject: 'Hello', html: '<p>Hello</p>' })).rejects.toThrow(
      'Email provider returned 503.',
    )
  })

  it('uses safe no-op monitoring and rate limiting without optional services', async () => {
    const monitoring = initServerMonitoring({})
    const rateLimit = await createRateLimitBackend()

    expect(() => monitoring.captureException(new Error('test'))).not.toThrow()
    await expect(monitoring.flush()).resolves.toBe(true)
    expect(rateLimit.store).toBeNull()
    await expect(rateLimit.close()).resolves.toBeUndefined()
  })
})
