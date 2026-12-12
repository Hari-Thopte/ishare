import {
  BookOpen,
  Camera,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Flame,
  Home,
  LockKeyhole,
  LogOut,
  Menu,
  School,
  Search,
  Settings,
  ShieldCheck,
  Type,
  UploadCloud,
  UserCog,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { api } from '../lib/api.js'
import { ISLChatbot } from './ISLChatbot.jsx'
import { LanguageSelector } from './LanguageSelector.jsx'
import { Logo } from './Logo.jsx'
import { ThemeToggle } from './ThemeToggle.jsx'

const links = [
  { to: '/app', labelKey: 'nav.home', icon: Home, end: true },
  { to: '/app/learn', labelKey: 'nav.learn', icon: BookOpen },
  { to: '/app/practice', labelKey: 'nav.practice', icon: Camera },
  { to: '/app/fingerspelling', labelKey: 'nav.fingerspelling', icon: Type },
  { to: '/app/dictionary', labelKey: 'nav.dictionary', icon: Search },
  { to: '/app/classrooms', labelKey: 'nav.classrooms', icon: School },
  { to: '/app/progress', labelKey: 'nav.progress', icon: ChartNoAxesColumnIncreasing },
  { to: '/app/settings', labelKey: 'nav.settings', icon: Settings },
]

export function AppShell() {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [practiceAccess, setPracticeAccess] = useState(/** @type {import('../types.d.ts').PracticeAccessStatus | null} */ (null))
  const menuButtonRef = useRef(/** @type {HTMLButtonElement | null} */ (null))
  const navigationRef = useRef(/** @type {HTMLElement | null} */ (null))

  const isReviewer = Boolean(user?.isVerifiedReviewer || user?.role === 'verified_reviewer')
  const isAdmin = user?.role === 'admin'
  const navLinks = [
    ...links.slice(0, 6),
    { to: '/app/contributions', labelKey: 'nav.contributions', icon: UploadCloud },
    ...(isReviewer ? [{ to: '/app/moderation', labelKey: 'nav.moderation', icon: ShieldCheck }] : []),
    ...(isAdmin ? [{ to: '/app/admin/roles', labelKey: 'nav.adminRoles', icon: UserCog }] : []),
    ...links.slice(6),
  ]

  useEffect(() => {
    let active = true
    const loadPracticeAccess = () => {
      api('/practice/access')
        .then((access) => {
          if (active) setPracticeAccess(access)
        })
        .catch(() => {
          if (active) setPracticeAccess({ unlocked: false, requiredLevel: 5 })
        })
    }
    loadPracticeAccess()
    window.addEventListener('ishare:progress-updated', loadPracticeAccess)
    return () => {
      active = false
      window.removeEventListener('ishare:progress-updated', loadPracticeAccess)
    }
  }, [])

  const closeNavigation = () => {
    setMobileOpen(false)
    requestAnimationFrame(() => menuButtonRef.current?.focus())
  }

  useEffect(() => {
    if (!mobileOpen) return undefined
    const panel = navigationRef.current
    const focusable = panel ? /** @type {HTMLElement[]} */ ([...panel.querySelectorAll('a[href], button:not([disabled])')]) : []
    focusable[0]?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (/** @type {KeyboardEvent} */ event) => {
      if (event.key === 'Escape') closeNavigation()
      if (event.key !== 'Tab' || !focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileOpen])

  const signOut = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <a href="#main-content" className="skip-link">
        {t('nav.skip')}
      </a>
      <button
        ref={menuButtonRef}
        className="fixed left-4 top-4 z-50 rounded-full bg-[var(--surface)] p-3 shadow-lg md:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label={t('nav.open')}
        aria-expanded={mobileOpen}
        aria-controls="app-navigation"
      >
        <Menu size={21} />
      </button>
      {mobileOpen && (
        <button
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={closeNavigation}
          aria-label={t('nav.closeOverlay')}
          tabIndex={-1}
        />
      )}

      <aside
        ref={navigationRef}
        id="app-navigation"
        aria-label={t('nav.learner')}
        aria-modal={mobileOpen || undefined}
        role={mobileOpen ? 'dialog' : undefined}
        className={`app-sidebar fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r px-5 py-6 transition-transform md:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-2">
          <Logo />
          <button className="md:hidden" onClick={closeNavigation} aria-label={t('nav.close')}>
            <X size={22} />
          </button>
        </div>

        <div className="mt-9 rounded-[1.5rem] bg-[var(--dark-panel)] p-4 text-white">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-[var(--yellow)] font-bold text-[var(--ink)]">
              {user?.name?.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{user?.name}</p>
              <p className="text-xs text-white/55">{t('nav.curiousSigner')}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-white/8 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-white/70">
              <Flame size={15} className="text-[var(--coral)]" /> {t('nav.dailyStreak')}
            </span>
            <strong>{t('nav.days', { count: user?.streak ?? 0 })}</strong>
          </div>
        </div>

        <LanguageSelector className="mt-4 w-full" />
        <ThemeToggle className="mt-3 w-full" />

        <nav className="mt-5 space-y-1.5" aria-label={t('nav.main')}>
          {navLinks.map(({ to, labelKey, icon: Icon, end }) => {
            const label = t(labelKey)
            const practiceLocked = to === '/app/practice' && !practiceAccess?.unlocked
            if (practiceLocked) {
              return (
                <div
                  key={to}
                  aria-disabled="true"
                  title={t('nav.unlockTitle')}
                  className="flex cursor-not-allowed items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-[var(--muted)] opacity-55"
                >
                  <Icon size={19} strokeWidth={2} />
                  <span>
                    {label}
                    <small className="block text-[9px] font-bold uppercase tracking-wide">{t('nav.unlock')}</small>
                  </span>
                  <LockKeyhole size={15} className="ml-auto" />
                </div>
              )
            }
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${isActive ? 'bg-[var(--lime)] text-[var(--ink)]' : 'text-[var(--muted)] hover:bg-black/4 hover:text-[var(--ink)]'}`
                }
              >
                <Icon size={19} strokeWidth={2} />
                <span>{label}</span>
                <ChevronRight size={16} className="ml-auto opacity-50" />
              </NavLink>
            )
          })}
        </nav>

        <div className="mt-auto">
          <div className="mb-4 px-3 text-xs leading-relaxed text-[var(--muted)]">{t('nav.sourceNote')}</div>
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-[var(--muted)] hover:bg-black/4 hover:text-[var(--ink)]"
          >
            <LogOut size={18} /> {t('nav.signOut')}
          </button>
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="min-h-screen md:ml-[268px]">
        <Outlet />
      </main>
      <ISLChatbot />
    </div>
  )
}
