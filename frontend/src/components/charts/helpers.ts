import type { ChartTokens } from './chartTheme'

/** Mark specs shared by all charts (thin marks, rounded data ends, 2px lines, >= 8px markers). */
export const marks = {
  barWidth: '58%',
  barMaxWidth: 26,
  barRadiusV: [4, 4, 0, 0] as [number, number, number, number],
  barRadiusH: [0, 4, 4, 0] as [number, number, number, number],
  lineWidth: 2,
  symbolSize: 8,
}

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`

/** Tooltip row: coloured marker + label + value, written in text tokens (never the series colour). */
export function tooltipRow(color: string, label: string, value: string) {
  return `<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;min-width:160px">
    <span style="display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:${color}"></span>${label}</span>
    <b style="font-variant-numeric:tabular-nums">${value}</b></div>`
}

export function tooltipTitle(title: string) {
  return `<div style="font-weight:600;margin-bottom:4px">${title}</div>`
}

/** Bar fill for a signed value on the diverging pair (risk up = red pole, risk down = teal pole). */
export const signColor = (t: ChartTokens, value: number) => (value >= 0 ? t.divergingPos : t.divergingNeg)

/** Pick evenly spaced steps from the sequential ramp for an ordinal set of n items. */
export function sequentialSteps(t: ChartTokens, n: number) {
  const ramp = t.sequential.slice(2) // skip the steps closest to the surface: ordinal marks must stay visible
  if (n <= 1) return [ramp[ramp.length - 1]]
  return Array.from({ length: n }, (_, i) => ramp[Math.round((i * (ramp.length - 1)) / (n - 1))])
}

/** Stable colour per model name, so a model keeps its colour across every chart (colour follows the entity). */
export const MODEL_ORDER = [
  'XGBoost (tuned)',
  'LogReg (L2) + affordability',
  'Random forest',
  'LightGBM (tuned)',
  'Decision tree (depth 8)',
  'HistGradientBoosting',
  'LogReg (L2)',
  'CatBoost',
]
export function modelColor(t: ChartTokens, name: string) {
  const i = MODEL_ORDER.indexOf(name)
  return i >= 0 ? t.series[i] : t.neutral
}
