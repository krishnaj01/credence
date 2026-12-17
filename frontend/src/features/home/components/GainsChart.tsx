import { EChart } from '@/components/charts/EChart'
import { modelColor, pct, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import type { Evaluation } from '@/types/results'

/** Cumulative share of defaults caught when declining the riskiest x% first (test set). */
export function GainsChart({ evaluation, height = 300 }: { evaluation: Evaluation; height?: number }) {
  const models = Object.keys(evaluation.gains)
  const x = Array.from({ length: 11 }, (_, i) => i / 10)
  const baseRate = evaluation.test_default_rate

  return (
    <EChart
      height={height}
      ariaLabel="Cumulative gains curves on the test set for the final model and the benchmark"
      deps={[evaluation]}
      option={(t) => ({
        legend: { data: models },
        grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: {
          trigger: 'axis',
          formatter: (ps: { seriesName: string; value: [number, number]; color: string }[]) =>
            tooltipTitle(`Decline riskiest ${pct(ps[0].value[0])}`) +
            ps.map((p) => tooltipRow(p.color, p.seriesName, pct(p.value[1], 1))).join(''),
        },
        xAxis: { type: 'value', min: 0, max: 1, name: 'Share declined', nameLocation: 'middle', nameGap: 26, axisLabel: { formatter: (v: number) => pct(v) } },
        yAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: (v: number) => pct(v) } },
        series: [
          ...models.map((m) => ({
            name: m,
            type: 'line',
            smooth: 0.2,
            symbolSize: t.marks.symbolSize,
            lineStyle: { width: t.marks.lineWidth },
            itemStyle: { color: modelColor(t, m) },
            data: x.map((v, i) => [v, i === 0 ? 0 : evaluation.gains[m][i - 1].cum_pct_of_defaults]),
          })),
          {
            name: 'Random',
            type: 'line',
            silent: true,
            symbol: 'none',
            lineStyle: { width: t.marks.ruleWidth, type: 'dashed', color: t.axis },
            data: [[0, 0], [1, 1]],
          },
          {
            name: 'Perfect',
            type: 'line',
            silent: true,
            symbol: 'none',
            lineStyle: { width: t.marks.ruleWidth, type: 'dotted', color: t.axis },
            data: [[0, 0], [baseRate, 1], [1, 1]],
          },
        ],
      })}
    />
  )
}
