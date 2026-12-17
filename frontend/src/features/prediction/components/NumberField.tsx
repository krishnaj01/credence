import { useId, useState } from 'react'
import { cn } from '@/lib/cn'

interface NumberFieldProps {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  /** Hard limits accepted by the API. */
  min: number
  max: number
  /** Slider range: typically the 1st–99th percentile of the training data. */
  sliderMin: number
  sliderMax: number
  step?: number
  prefix?: string
  suffix?: string
  hint?: string
  error?: string
  /** Show an "unknown" toggle that sends null (the model handles missing values). */
  allowUnknown?: boolean
}

/** Number input + range slider. The text box accepts the full valid range; the slider covers typical values. */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  sliderMin,
  sliderMax,
  step = 1,
  prefix,
  suffix,
  hint,
  error,
  allowUnknown,
}: NumberFieldProps) {
  const id = useId()
  const [text, setText] = useState(value == null ? '' : String(value))
  const unknown = value == null

  // Keep the text box in sync when the value changes elsewhere (slider, preset, reset), adjusting state during render
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (value != null && Number(text) !== value) setText(String(value))
  }

  const commit = (raw: string) => {
    setText(raw)
    const n = Number(raw)
    if (raw.trim() !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)))
  }
  const sliderValue = Math.min(sliderMax, Math.max(sliderMin, value ?? sliderMin))
  const fill = ((sliderValue - sliderMin) / (sliderMax - sliderMin)) * 100

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-text">
          {label}
        </label>
        {allowUnknown && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-muted select-none">
            <input
              type="checkbox"
              className="size-3.5 accent-[var(--accent)]"
              checked={unknown}
              onChange={(e) => onChange(e.target.checked ? null : Number(text) || Math.round((sliderMin + sliderMax) / 2))}
            />
            Unknown
          </label>
        )}
      </div>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-faint">{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className={cn('field', prefix && 'pl-7', suffix && 'pr-12')}
          value={unknown ? '' : text}
          placeholder={unknown ? 'Unknown' : undefined}
          disabled={unknown}
          min={min}
          max={max}
          step={step}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${id}-help` : undefined}
          onChange={(e) => commit(e.target.value)}
          onBlur={() => value != null && setText(String(value))}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-xs text-faint">{suffix}</span>}
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        className="range"
        min={sliderMin}
        max={sliderMax}
        step={step}
        value={sliderValue}
        disabled={unknown}
        style={{ ['--range-fill' as string]: `${fill}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {(error || hint) && (
        <p id={`${id}-help`} className={cn('text-[11px]', error ? 'text-bad' : 'text-faint')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}
