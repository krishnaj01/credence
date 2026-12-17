import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Card } from './Card'

interface StatCardProps {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: LucideIcon
  className?: string
}

export function StatCard({ label, value, sub, icon: Icon, className }: StatCardProps) {
  return (
    <Card className={cn('group relative overflow-hidden p-5', className)}>
      <div className="pointer-events-none absolute inset-x-0 -top-24 h-40 opacity-0 transition-opacity duration-500 glow-bg group-hover:opacity-100" />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        {Icon && (
          <span className="grid size-8 place-items-center rounded-sm bg-accent-soft text-accent">
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="relative mt-3 text-[28px] leading-none font-bold tracking-tight text-text">{value}</p>
      {sub && <p className="relative mt-2 text-xs leading-relaxed text-muted">{sub}</p>}
    </Card>
  )
}
