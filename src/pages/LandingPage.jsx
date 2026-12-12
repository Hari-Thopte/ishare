import { ArrowDown, ArrowRight, BookOpen, Camera, CheckCircle2, Globe2, Play, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LanguageSelector } from '../components/LanguageSelector.jsx'
import { AnimatedLogo, Logo } from '../components/Logo.jsx'
import { SignAvatar3D } from '../components/SignAvatar3D.jsx'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'

const features = [
  { icon: BookOpen, number: '01', title: 'Short visual lessons', copy: 'Learn useful ISL vocabulary in focused, beginner-friendly sets.' },
  { icon: Camera, number: '02', title: 'Camera practice', copy: 'Use live hand landmarks to check framing before recording practice.' },
  { icon: Sparkles, number: '03', title: 'Progress that sticks', copy: 'Build streaks, collect XP, and see what to practise next.' },
]

export function LandingPage() {
  const { language, t } = useLanguage()

  return (
    <div className="landing-page min-h-screen overflow-hidden bg-[var(--paper)] text-[var(--ink)]">
      <div className="noise" />
      <nav className="relative z-20 mx-auto flex max-w-[1240px] items-center justify-between px-6 py-6 lg:px-10">
        <Logo />
        <div className="hidden items-center gap-8 text-sm font-semibold text-[var(--muted)] lg:flex">
          <a href="#how" className="hover:text-[var(--ink)]">
            {t('landing.how')}
          </a>
          <a href="#why" className="hover:text-[var(--ink)]">
            {t('landing.why')}
          </a>
          <a href="https://islrtc.nic.in/faq/" target="_blank" rel="noreferrer" className="hover:text-[var(--ink)]">
            {t('landing.resources')}
          </a>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <LanguageSelector compact />
          <Link to="/auth" className="button button-dark !px-3 !py-3 sm:!px-5" aria-label={t('landing.start')}>
            <span className="hidden sm:inline">{t('landing.start')}</span> <ArrowRight size={17} />
          </Link>
        </div>
      </nav>

      <main>
        <section className="landing-panel landing-logo-panel" aria-label="Ishare animated introduction">
          <AnimatedLogo variant="panel" />
          <a href="#start" className="landing-logo-panel__cue">
            {t('landing.continue')} <ArrowDown size={17} aria-hidden="true" />
          </a>
        </section>

        <section
          id="start"
          className="landing-panel relative mx-auto grid max-w-[1240px] items-center gap-12 px-6 pb-24 pt-12 lg:grid-cols-[1.06fr_.94fr] lg:px-10 lg:pt-2"
        >
          <div className="relative z-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/55 px-4 py-2 text-xs font-bold tracking-[0.15em] backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[var(--coral)]" /> {t('landing.language')}
            </div>
            <h1 className="landing-hero-title font-display text-[clamp(4rem,8.3vw,7.6rem)] font-bold leading-[0.82] tracking-[-0.075em]">
              <span className="block">{t('landing.heroLine')}</span>
              <span className="relative inline-block text-[var(--coral)]">
                {t('landing.heroAccent')}
                <span className="absolute -bottom-1 left-1 h-2 w-[95%] -rotate-1 rounded-full bg-[var(--yellow)]" />
              </span>
              {language === 'hi' ? '।' : '.'}
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-8 text-[var(--muted)]">{t('landing.heroCopy')}</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/auth" className="button button-dark">
                {t('landing.demo')} <ArrowRight size={18} />
              </Link>
              <a href="#how" className="button button-ghost">
                <Play size={17} fill="currentColor" /> {t('landing.watch')}
              </a>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-[var(--muted)]">
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--green)]" /> {t('landing.noCard')}
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--green)]" /> {t('landing.beginner')}
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--green)]" /> {t('landing.bilingual')}
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[540px]">
            <div className="absolute -left-12 -top-12 h-48 w-48 rounded-full bg-[var(--lime)] blur-[1px]" />
            <div className="absolute -bottom-8 -right-12 h-56 w-56 rounded-full bg-[var(--yellow)]" />
            <div className="relative rotate-[2deg] rounded-[2.8rem] bg-[var(--dark-panel)] p-3 shadow-[0_40px_80px_rgba(31,35,32,.22)]">
              <div className="relative min-h-[550px] overflow-hidden rounded-[2.25rem] bg-[#e7ded3]">
                <div className="absolute inset-x-0 top-0 flex items-center justify-between p-6 text-xs font-bold">
                  <span>LESSON 01</span>
                  <span>02:18</span>
                </div>
                <div className="absolute inset-0 grid place-items-center">
                  <div className="landing-avatar-frame relative mt-4 grid h-[430px] w-[350px] max-w-[92%] place-items-center overflow-hidden rounded-[3rem] bg-[var(--coral)] p-2">
                    <SignAvatar3D term="Hello" decorative />
                    <div className="absolute -right-4 top-7 rounded-2xl bg-white px-4 py-3 shadow-xl">
                      <p className="text-[10px] font-bold tracking-[.13em] text-[var(--muted)]">TODAY’S SIGN</p>
                      <p className="mt-1 font-display text-2xl font-bold">Hello</p>
                    </div>
                  </div>
                </div>
                <div className="absolute inset-x-5 bottom-5 rounded-[1.7rem] bg-white/90 p-5 backdrop-blur">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold tracking-[.13em] text-[var(--coral)]">EVERYDAY GREETINGS</p>
                      <p className="mt-1 font-display text-2xl font-bold">Start a conversation</p>
                    </div>
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--dark-panel)] text-white">
                      <Play size={18} fill="currentColor" />
                    </div>
                  </div>
                  <div className="mt-4 h-1.5 rounded-full bg-black/8">
                    <div className="h-full w-[42%] rounded-full bg-[var(--coral)]" />
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -left-16 bottom-20 hidden -rotate-6 rounded-2xl bg-white px-5 py-4 shadow-xl sm:block">
              <p className="text-[10px] font-bold tracking-[.15em] text-[var(--muted)]">CURRENT STREAK</p>
              <p className="mt-1 font-display text-3xl font-bold">4 days</p>
            </div>
          </div>
        </section>

        <section id="how" className="landing-panel flex items-center bg-[var(--dark-panel)] py-24 text-white">
          <div className="mx-auto max-w-[1240px] px-6 lg:px-10">
            <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <p className="eyebrow !text-[var(--yellow-bright)]">A BETTER WAY TO BEGIN</p>
                <h2 className="mt-4 max-w-md font-display text-5xl font-bold leading-[.95] tracking-[-.055em] md:text-6xl">
                  See it. Sign it. Remember it.
                </h2>
              </div>
              <p className="max-w-2xl self-end text-lg leading-8 text-white/60">
                Ishare turns a large dictionary into a small daily habit. Each loop combines trusted source material, active practice, and
                lightweight feedback.
              </p>
            </div>
            <div className="mt-16 grid gap-px overflow-hidden rounded-[2rem] bg-white/12 md:grid-cols-3">
              {features.map(({ icon: Icon, number, title, copy }) => (
                <article key={number} className="group bg-[var(--dark-panel)] p-8 transition hover:bg-white/[.04] lg:p-10">
                  <div className="flex items-center justify-between">
                    <div className="grid h-13 w-13 place-items-center rounded-2xl bg-white/8 text-[var(--lime-bright)]">
                      <Icon size={24} />
                    </div>
                    <span className="font-display text-4xl font-bold text-white/15">{number}</span>
                  </div>
                  <h3 className="mt-12 font-display text-2xl font-bold">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-white/55">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="why" className="landing-panel mx-auto grid max-w-[1240px] items-center px-6 py-24 lg:px-10">
          <div className="grid items-center gap-12 rounded-[2.5rem] bg-[var(--lime)] p-8 md:p-12 lg:grid-cols-[1fr_.75fr] lg:p-16">
            <div>
              <div className="flex items-center gap-3 text-xs font-bold tracking-[.15em]">
                <Globe2 size={18} /> BUILT FOR AN INCLUSIVE INDIA
              </div>
              <h2 className="mt-6 max-w-2xl font-display text-5xl font-bold leading-[.95] tracking-[-.06em] md:text-6xl">
                A shared language starts with one sign.
              </h2>
              <p className="mt-6 max-w-xl text-base leading-7 text-[var(--ink)]/65">
                For students, teachers, families, healthcare teams, and anyone who wants to communicate with more care.
              </p>
              <Link to="/auth" className="button button-dark mt-8">
                Begin lesson one <ArrowRight size={18} />
              </Link>
            </div>
            <div className="grid aspect-square place-items-center rounded-full bg-[var(--paper)] text-[clamp(7rem,15vw,13rem)] shadow-inner">
              🫶
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0a0a0a] px-6 py-10 text-white">
        <div className="mx-auto grid max-w-[1240px] gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <Logo variant="footer" />
          <div className="flex flex-col gap-2 text-xs text-white/55 sm:items-end sm:text-right">
            <p>© 2026 Ishare · Hackathon MVP</p>
            <p>Learning content should be reviewed by qualified ISL educators before production use.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
