/**
 * @param {{ apiKey?: string, from?: string }} [options]
 */
export function createMailer({ apiKey, from = 'Ishare <noreply@example.com>' } = {}) {
  return {
    configured: Boolean(apiKey),
    async send(/** @type {import('./types.js').MailOptions} */ { to, subject, html }) {
      if (!apiKey) return { delivered: false }
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, html }),
      })
      if (!response.ok) throw new Error(`Email provider returned ${response.status}.`)
      return { delivered: true }
    },
  }
}
