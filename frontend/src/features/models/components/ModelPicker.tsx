import { Check } from 'lucide-react'
import { useMemo } from 'react'
import { readChartTokens } from '@/components/charts/chartTheme'
import { modelColor } from '@/components/charts/helpers'
import { cn } from '@/lib/cn'
import { useThemeStore } from '@/stores/themeStore'

interface ModelPickerProps {
  models: string[]
  selected: string[]
  onChange: (selected: string[]) => void
}

/** Toggle chips for choosing which models appear on a chart; each chip shows the model's fixed colour. */
export function ModelPicker({ models, selected, onChange }: ModelPickerProps) {
  const theme = useThemeStore((s) => s.resolved)
  // `theme` is intentional: tokens are re-read from the DOM after the theme switches
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const tokens = useMemo(() => readChartTokens(), [theme])
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Models shown">
      {models.map((m) => {
        const on = selected.includes(m)
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((s) => s !== m) : [...selected, m])}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-all',
              on ? 'border-border-strong bg-surface text-text shadow-sm' : 'border-border text-faint hover:text-muted',
            )}
          >
            <span className="grid size-3.5 place-items-center rounded-[4px]" style={{ background: on ? modelColor(tokens, m) : 'transparent', border: `1.5px solid ${modelColor(tokens, m)}` }}>
              {on && <Check className="size-2.5 text-surface" strokeWidth={3} />}
            </span>
            {m}
          </button>
        )
      })}
    </div>
  )
}
