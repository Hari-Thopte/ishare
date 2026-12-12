/**
 * @param {{ eyebrow?: string, title: string, copy?: string, action?: import('react').ReactNode }} props
 */
export function PageHeader({ eyebrow = '', title, copy = '', action = null }) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-2 max-w-3xl font-display text-4xl font-bold tracking-[-0.055em] text-[var(--ink)] md:text-5xl">{title}</h1>
        {copy && <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--muted)] md:text-base">{copy}</p>}
      </div>
      {action}
    </header>
  )
}
