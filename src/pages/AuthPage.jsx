import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LanguageSelector } from '../components/LanguageSelector.jsx'
import { Logo } from '../components/Logo.jsx'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'

export function AuthPage() {
  const showDemoLogin = !import.meta.env.PROD || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true'
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login, register } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  const submit = async (event, demo = false) => {
    event?.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (demo) await login({ email: 'demo@ishare.app', password: 'demo1234' })
      else if (mode === 'login') await login({ email: form.email, password: form.password })
      else await register(form)
      navigate(location.state?.from || '/app', { replace: true })
    } catch (authError) {
      setError(authError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-[var(--paper)] lg:grid-cols-[.88fr_1.12fr]">
      <section className="relative hidden overflow-hidden bg-[var(--dark-panel)] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -left-28 top-[35%] h-96 w-96 rounded-full bg-[var(--coral)]" />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[var(--lime)]" />
        <div className="relative z-10 flex flex-col items-start gap-4 xl:flex-row xl:justify-between">
          <Logo variant="auth" />
          <div className="flex items-center gap-2">
            <ThemeToggle compact className="theme-toggle--inverse" />
            <LanguageSelector compact dark />
          </div>
        </div>
        <div className="relative z-10 my-auto max-w-xl">
          <p className="eyebrow !text-[var(--yellow-bright)]">{t('auth.welcome')}</p>
          <h1 className="mt-4 font-display text-6xl font-bold leading-[.9] tracking-[-.06em]">{t('auth.headline')}</h1>
          <div className="mt-10 space-y-4 text-sm text-white/65">
            {['auth.featureLessons', 'auth.featureCamera', 'auth.featureProgress'].map((key) => (
              <div key={key} className="flex items-center gap-3">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[var(--lime-bright)]">
                  <Check size={14} />
                </span>
                {t(key)}
              </div>
            ))}
          </div>
        </div>
        <p className="relative z-10 text-xs text-white/35">Indian Sign Language learning · Hackathon MVP</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[460px]">
          <div className="mb-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between lg:hidden">
            <Logo variant="auth" />
            <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
              <ThemeToggle compact />
              <LanguageSelector compact />
              <Link to="/" className="text-sm font-semibold">
                {t('auth.back')}
              </Link>
            </div>
          </div>
          <Link
            to="/"
            className="mb-12 hidden items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] lg:flex"
          >
            <ArrowLeft size={17} /> {t('auth.backHome')}
          </Link>
          <p className="eyebrow">{mode === 'login' ? t('auth.welcomeBack') : t('auth.createProfile')}</p>
          <h2 className="mt-3 font-display text-5xl font-bold tracking-[-.055em]">
            {mode === 'login' ? t('auth.continueTitle') : t('auth.startTitle')}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{mode === 'login' ? t('auth.loginCopy') : t('auth.registerCopy')}</p>

          <div className="mt-8 grid grid-cols-2 rounded-2xl bg-black/5 p-1">
            {['login', 'register'].map((item) => (
              <button
                key={item}
                onClick={() => {
                  setMode(item)
                  setError('')
                }}
                className={`rounded-xl py-3 text-sm font-bold capitalize transition ${mode === item ? 'bg-white shadow-sm' : 'text-[var(--muted)]'}`}
              >
                {item === 'login' ? t('auth.signIn') : t('auth.createAccount')}
              </button>
            ))}
          </div>

          <form className="mt-7 space-y-5" onSubmit={submit}>
            {mode === 'register' && (
              <label className="field-label">
                {t('auth.name')}
                <input
                  className="field"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Harshika Thopte"
                />
              </label>
            )}
            <label className="field-label">
              {t('auth.email')}
              <input
                className="field"
                required
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="you@example.com"
              />
            </label>
            <label className="field-label">
              {t('auth.password')}
              <span className="relative block">
                <input
                  className="field pr-12"
                  required
                  minLength={6}
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder={t('auth.passwordHint')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  aria-label={t('auth.togglePassword')}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {mode === 'login' && (
              <div className="-mt-2 text-right">
                <Link to="/forgot-password" className="text-xs font-bold text-[var(--muted)] underline underline-offset-4">
                  {t('auth.forgot')}
                </Link>
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </p>
            )}
            <button disabled={busy} className="button button-dark w-full justify-center disabled:opacity-55">
              {busy ? t('auth.wait') : mode === 'login' ? t('auth.signIn') : t('auth.createMine')} <ArrowRight size={18} />
            </button>
          </form>

          {showDemoLogin && (
            <>
              <div className="my-6 flex items-center gap-4 text-[10px] font-bold tracking-[.14em] text-[var(--muted)] before:h-px before:flex-1 before:bg-black/10 after:h-px after:flex-1 after:bg-black/10">
                {t('auth.or')}
              </div>
              <button disabled={busy} onClick={(event) => submit(event, true)} className="button button-ghost w-full justify-center">
                {t('auth.demo')} <span className="text-xs text-[var(--muted)]">demo@ishare.app</span>
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
