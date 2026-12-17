import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
}

interface SegmentedProps<T extends string> {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  className?: string
  ariaLabel: string
}

/** Segmented control / tab list with keyboard support (arrow keys move between options). */
export function Segmented<T extends string>({ items, value, onChange, size = 'md', className, ariaLabel }: SegmentedProps<T>) {
  const id = useId()
  const move = (dir: 1 | -1) => {
    const i = items.findIndex((it) => it.value === value)
    const next = items[(i + dir + items.length) % items.length]
    onChange(next.value)
    document.getElementById(`${id}-${next.value}`)?.focus()
  }
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('inline-flex max-w-full overflow-x-auto rounded-sm border border-border bg-surface-2 p-1', className)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') move(1)
        if (e.key === 'ArrowLeft') move(-1)
      }}
    >
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            id={`${id}-${item.value}`}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cn(
              'rounded-xs font-semibold whitespace-nowrap transition-all duration-200',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-body-sm',
              active ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
