import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow: string
  title: ReactNode
  description: ReactNode
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="relative mb-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-overline text-accent uppercase">{eyebrow}</p>
          <h1 className="text-3xl font-bold tracking-tight text-text sm:text-page-title sm:leading-heading">{title}</h1>
          <p className="text-title leading-relaxed text-muted">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  )
}

export function SectionTitle({ title, description, id }: { title: string; description?: ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-4 scroll-mt-24 space-y-1">
      <h2 className="text-xl font-bold tracking-tight text-text">{title}</h2>
      {description && <p className="max-w-3xl text-sm leading-relaxed text-muted">{description}</p>}
    </div>
  )
}
