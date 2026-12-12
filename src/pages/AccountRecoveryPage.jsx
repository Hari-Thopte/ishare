import { ArrowRight, CheckCircle2, KeyRound, MailCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LanguageSelector } from '../components/LanguageSelector.jsx'
import { Logo } from '../components/Logo.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'

export function PasswordResetPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [email, setEmail] = useState('')
  const [passwords, setPasswords] = useState({ password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [developmentToken, setDevelopmentToken] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (token) {
        if (passwords.password !== passwords.confirm) throw new Error('Passwords do not match.')
        const result = await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password: passwords.password }) })
        setMessage(result.message)
      } else {
        const result = await api('/auth/request-password-reset', { method: 'POST', body: JSON.stringify({ email }) })
        setMessage(result.message)
        setDevelopmentToken(result.developmentToken || '')
      }
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AccountCard
      icon={KeyRound}
      eyebrow={token ? 'CHOOSE A NEW PASSWORD' : 'ACCOUNT RECOVERY'}
      title={token ? 'Reset your password.' : 'Find your account.'}
    >
      {message ? (
        <div className="rounded-2xl bg-[var(--lime)]/45 p-5 text-sm font-semibold" role="status">
          <CheckCircle2 size={20} className="mb-2" />
          {message}
          {developmentToken && (
            <Link className="mt-4 block underline" to={`/forgot-password?token=${encodeURIComponent(developmentToken)}`}>
              Use local development reset link
            </Link>
          )}
          <Link className="mt-4 block text-[var(--green)] underline" to="/auth">
            Return to sign in
          </Link>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit}>
          {token ? (
            <>
              <label className="field-label">
                New password
                <input
                  autoComplete="new-password"
                  required
                  minLength={8}
                  type="password"
                  className="field"
                  value={passwords.password}
                  onChange={(event) => setPasswords({ ...passwords, password: event.target.value })}
                />
              </label>
              <label className="field-label">
                Confirm password
                <input
                  autoComplete="new-password"
                  required
                  minLength={8}
                  type="password"
                  className="field"
                  value={passwords.confirm}
                  onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })}
                />
              </label>
            </>
          ) : (
            <label className="field-label">
              Email address
              <input
                autoComplete="email"
                required
                type="email"
                className="field"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          )}
          {error && (
            <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy} className="button button-dark w-full justify-center disabled:opacity-50">
            {busy ? 'Please wait…' : token ? 'Update password' : 'Send reset link'} <ArrowRight size={17} />
          </button>
        </form>
      )}
    </AccountCard>
  )
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [state, setState] = useState({ status: 'loading', message: 'Verifying your email…' })
  const { refreshUser } = useAuth()

  useEffect(() => {
    if (!token) {
      setState({ status: 'error', message: 'This verification link is missing its token.' })
      return
    }
    api('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) })
      .then(async (result) => {
        await refreshUser().catch(() => {})
        setState({ status: 'success', message: result.message })
      })
      .catch((error) => setState({ status: 'error', message: error.message }))
  }, [refreshUser, token])

  return (
    <AccountCard
      icon={MailCheck}
      eyebrow="EMAIL VERIFICATION"
      title={state.status === 'success' ? 'Email verified.' : 'Confirming your email.'}
    >
      <div
        className={`rounded-2xl p-5 text-sm font-semibold ${state.status === 'error' ? 'bg-red-50 text-red-700' : state.status === 'success' ? 'bg-[var(--lime)]/45' : 'bg-black/[.035]'}`}
        role="status"
      >
        {state.message}
      </div>
      <Link to="/app/settings" className="button button-dark mt-6 w-full justify-center">
        Continue <ArrowRight size={17} />
      </Link>
    </AccountCard>
  )
}

function AccountCard({ icon: Icon, eyebrow, title, children }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--paper)] px-6 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-4">
          <Logo variant="auth" />
          <LanguageSelector compact />
        </div>
        <section className="mt-10 rounded-[2rem] border border-black/7 bg-white p-7 shadow-sm md:p-9">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--yellow)]">
            <Icon size={22} />
          </span>
          <p className="eyebrow mt-6">{eyebrow}</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-[-.05em]">{title}</h1>
          <div className="mt-7">{children}</div>
        </section>
      </div>
    </main>
  )
}
