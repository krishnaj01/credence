import { AlertTriangle, Info, Lightbulb, Sparkles, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Kind = 'info' | 'why' | 'tip' | 'warn'

const styles: Record<Kind, { icon: LucideIcon; label: string; className: string }> = {
  info: { icon: Info, label: 'Note', className: 'border-accent/25 bg-accent-soft text-accent' },
  why: { icon: Sparkles, label: 'Why it matters', className: 'border-accent-2/25 bg-accent-soft text-accent-2' },
  tip: { icon: Lightbulb, label: 'Insight', className: 'border-good/25 bg-good-soft text-good' },
  warn: { icon: AlertTriangle, label: 'Caveat', className: 'border-warn/30 bg-warn-soft text-warn' },
}

export function Callout({ kind = 'info', title, children, className }: { kind?: Kind; title?: string; children: ReactNode; className?: string }) {
  const { icon: Icon, label, className: tone } = styles[kind]
  return (
    <div className={cn('flex gap-3 rounded-md border p-4', tone, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1 text-sm leading-relaxed">
        <p className="font-semibold">{title ?? label}</p>
        <div className="text-muted [&_strong]:text-text">{children}</div>
      </div>
    </div>
  )
}
