import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'

interface ConfusionMatrixProps {
  TN: number
  FP: number
  FN: number
  TP: number
  className?: string
}

/** 2×2 confusion matrix: rows are the actual outcome, columns the decision. Correct cells use the good tone, errors the bad tone. */
export function ConfusionMatrix({ TN, FP, FN, TP, className }: ConfusionMatrixProps) {
  const total = TN + FP + FN + TP
  const cells = [
    { label: 'Repaid · approved', short: 'TN', value: TN, ok: true },
    { label: 'Repaid · declined', short: 'FP', value: FP, ok: false },
    { label: 'Defaulted · approved', short: 'FN', value: FN, ok: false },
    { label: 'Defaulted · declined', short: 'TP', value: TP, ok: true },
  ]
  return (
    <div className={cn('grid grid-cols-[auto_1fr_1fr] gap-2 text-sm', className)} role="table" aria-label="Confusion matrix">
      <span />
      <span className="text-center text-[11px] font-semibold tracking-wide text-muted uppercase" role="columnheader">Approved</span>
      <span className="text-center text-[11px] font-semibold tracking-wide text-muted uppercase" role="columnheader">Declined</span>
      {[0, 1].map((row) => (
        <div key={row} className="contents" role="row">
          <span className="self-center pr-2 text-[11px] font-semibold tracking-wide text-muted uppercase" role="rowheader">
            {row === 0 ? 'Repaid' : 'Defaulted'}
          </span>
          {cells.slice(row * 2, row * 2 + 2).map((c) => (
            <div
              key={c.short}
              role="cell"
              title={c.label}
              className={cn(
                'rounded-md border px-3 py-3 text-center',
                c.ok ? 'border-good/25 bg-good-soft' : 'border-bad/25 bg-bad-soft',
              )}
            >
              <p className={cn('text-[11px] font-semibold', c.ok ? 'text-good' : 'text-bad')}>{c.short}</p>
              <p className="text-xl font-bold text-text tabular">{fmt.int(c.value)}</p>
              <p className="text-[11px] text-muted tabular">{fmt.pct(c.value / total)}</p>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
