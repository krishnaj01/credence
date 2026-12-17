import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface Column<T> {
  key: string
  header: ReactNode
  /** Cell renderer; defaults to the raw value at `key`. */
  render?: (row: T) => ReactNode
  /** Value used for sorting; defaults to the raw value at `key`. */
  sortValue?: (row: T) => number | string | null | undefined
  align?: 'left' | 'right'
  sortable?: boolean
}

interface DataTableProps<T> {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T, index: number) => string
  initialSort?: { key: string; desc: boolean }
  highlight?: (row: T) => boolean
  dense?: boolean
  caption?: string
  className?: string
}

export function DataTable<T>({ rows, columns, rowKey, initialSort, highlight, dense, caption, className }: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const get = col?.sortValue ?? ((r: T) => (r as Record<string, unknown>)[sort.key] as number | string)
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      if (va == null) return 1
      if (vb == null) return -1
      const cmp = va < vb ? -1 : va > vb ? 1 : 0
      return sort.desc ? -cmp : cmp
    })
  }, [rows, columns, sort])

  return (
    <div className={cn('overflow-x-auto rounded-md border border-border', className)}>
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-surface-2/70">
          <tr>
            {columns.map((col) => {
              const sortable = col.sortable !== false
              const active = sort?.key === col.key
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={active ? (sort!.desc ? 'descending' : 'ascending') : undefined}
                  className={cn(
                    'border-b border-border px-3 py-2.5 text-caption font-semibold tracking-wide whitespace-nowrap text-muted uppercase',
                    col.align === 'right' ? 'text-right' : 'text-left',
                  )}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className={cn('inline-flex items-center gap-1 hover:text-text', active && 'text-text')}
                      onClick={() => setSort({ key: col.key, desc: active ? !sort!.desc : true })}
                    >
                      {col.header}
                      {active && (sort!.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, i) => (
            <tr
              key={rowKey(row, i)}
              className={cn(
                'border-b border-border transition-colors last:border-b-0 hover:bg-surface-2/60',
                highlight?.(row) && 'bg-accent-soft hover:bg-accent-soft',
              )}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    'px-3 whitespace-nowrap text-text',
                    dense ? 'py-1.5' : 'py-2.5',
                    col.align === 'right' && 'text-right tabular',
                  )}
                >
                  {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '–')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
