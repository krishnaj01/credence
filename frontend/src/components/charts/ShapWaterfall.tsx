import { EChart } from './EChart'
import { signColor, tooltipRow, tooltipTitle } from './helpers'

export interface WaterfallItem {
  label: string
  value: string
  shap: number
}

interface ShapWaterfallProps {
  items: WaterfallItem[]
  baseValue: number
  /** Rows shown before the rest are folded into one "other features" row. */
  maxRows?: number
  height?: number
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

/**
 * Horizontal SHAP waterfall in log-odds: each bar starts where the previous one ended, from the
 * model's base value to the applicant's score. Red pushes towards default, teal away from it.
 */
export function ShapWaterfall({ items, baseValue, maxRows = 10, height }: ShapWaterfallProps) {
  const sorted = [...items].sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap))
  const shown = sorted.slice(0, maxRows)
  const rest = sorted.slice(maxRows)
  if (rest.length) shown.push({ label: `${rest.length} other features`, value: '', shap: rest.reduce((s, r) => s + r.shap, 0) })

  // Cumulative sum from the base value: each bar starts where the previous one ended
  const ends = shown.reduce<number[]>((acc, r) => [...acc, (acc.at(-1) ?? baseValue) + r.shap], [])
  const rows = shown.map((r, i) => ({ ...r, start: i === 0 ? baseValue : ends[i - 1], end: ends[i] }))
  const final = ends.at(-1) ?? baseValue
  const labels = rows.map((r) => (r.value ? `${r.label} = ${r.value}` : r.label))

  return (
    <EChart
      height={height ?? 64 + rows.length * 30}
      deps={[items, baseValue, maxRows]}
      ariaLabel="SHAP waterfall chart showing how each feature moves the predicted log-odds of default"
      option={(t) => ({
        grid: { left: 8, right: 24, top: 28, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: {
          trigger: 'item',
          formatter: (p: { dataIndex: number }) => {
            const r = rows[p.dataIndex]
            return (
              tooltipTitle(labels[p.dataIndex]) +
              tooltipRow(signColor(t, r.shap), 'Push (log-odds)', `${r.shap > 0 ? '+' : ''}${r.shap.toFixed(3)}`) +
              tooltipRow(t.neutral, 'Running P(default)', `${(sigmoid(r.end) * 100).toFixed(1)}%`)
            )
          },
        },
        xAxis: { type: 'value', name: 'log-odds of default', nameLocation: 'middle', nameGap: 24, scale: true },
        yAxis: {
          type: 'category',
          inverse: true,
          data: labels,
          axisLabel: { width: t.marks.labelWidth, overflow: 'truncate' },
        },
        series: [
          {
            type: 'custom',
            encode: { x: [0, 1], y: 2 },
            data: rows.map((r, i) => ({ value: [r.start, r.end, i, r.shap], itemStyle: { color: signColor(t, r.shap) } })),
            renderItem: (_params: unknown, api: {
              value: (i: number) => number
              coord: (v: [number, number]) => [number, number]
              size: (v: [number, number]) => [number, number]
              visual: (k: string) => string
            }) => {
              const a = api.coord([api.value(0), api.value(2)])
              const b = api.coord([api.value(1), api.value(2)])
              const h = Math.min(18, api.size([0, 1])[1] * 0.62)
              const w = Math.max(2, Math.abs(b[0] - a[0]))
              return {
                type: 'rect',
                shape: { x: Math.min(a[0], b[0]), y: a[1] - h / 2, width: w, height: h, r: t.marks.barRadius },
                style: { fill: api.visual('color') },
              }
            },
            markLine: {
              silent: true,
              symbol: 'none',
              lineStyle: { color: t.textMuted, type: 'dashed', width: t.marks.ruleWidth },
              label: { color: t.textMuted, fontSize: t.font.xs, position: 'start' },
              data: [
                { xAxis: baseValue, label: { formatter: `base ${(sigmoid(baseValue) * 100).toFixed(0)}%` } },
                { xAxis: final, lineStyle: { color: t.text, type: 'solid' }, label: { show: false } },
              ],
            },
          },
        ],
      })}
    />
  )
}
