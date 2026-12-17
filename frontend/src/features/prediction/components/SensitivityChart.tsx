import { EChart } from '@/components/charts/EChart'
import { tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { fmt } from '@/lib/format'
import type { Sensitivity, SensitivityFeature } from '@/types/results'

const MONEY: SensitivityFeature[] = ['loan_amnt', 'person_income']
const formatValue = (f: SensitivityFeature, v: number) =>
  MONEY.includes(f) ? fmt.compact(v) : f === 'loan_int_rate' ? `${v.toFixed(1)}%` : `${v}`

/** P(default) as one input sweeps its typical range, everything else held at the form's values. */
export function SensitivityChart({ data }: { data: Sensitivity }) {
  const { feature, points, threshold, current_value } = data
  return (
    <EChart
      height={300}
      deps={[data]}
      ariaLabel={`Line chart of predicted default probability as ${feature} changes`}
      option={(t) => ({
        grid: { left: 8, right: 24, top: 24, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: {
          trigger: 'axis',
          formatter: (ps: { value: [number, number] }[]) => {
            const [x, y] = ps[0].value
            return (
              tooltipTitle(MONEY.includes(feature) ? fmt.money(x) : formatValue(feature, x)) +
              tooltipRow(y >= threshold ? t.critical : t.good, 'P(default)', fmt.pct(y, 1)) +
              tooltipRow(t.neutral, 'Decision', y >= threshold ? 'Decline' : 'Approve')
            )
          },
        },
        xAxis: {
          type: 'value',
          scale: true,
          axisLabel: { formatter: (v: number) => formatValue(feature, v) },
        },
        yAxis: { type: 'value', min: 0, max: (v: { max: number }) => Math.max(0.3, Math.ceil(v.max * 10) / 10), axisLabel: { formatter: (v: number) => fmt.pct(v, 0) } },
        series: [
          {
            type: 'line',
            step: false,
            showSymbol: false,
            lineStyle: { width: t.marks.lineWidth, color: t.series[0] },
            itemStyle: { color: t.series[0] },
            areaStyle: { color: t.series[0], opacity: 0.08 },
            data: points.map((p) => [p.value, p.probability]),
            markArea: {
              silent: true,
              itemStyle: { color: t.critical, opacity: 0.06 },
              data: [[{ yAxis: threshold }, { yAxis: 1 }]],
            },
            markLine: {
              silent: true,
              symbol: 'none',
              data: [
                {
                  yAxis: threshold,
                  lineStyle: { color: t.critical, type: 'dashed', width: t.marks.ruleWidth },
                  label: { formatter: `decline ≥ ${threshold}`, position: 'insideStartTop', color: t.textMuted, fontSize: t.font.xs },
                },
                ...(current_value != null
                  ? [
                      {
                        xAxis: current_value,
                        lineStyle: { color: t.text, type: 'solid', width: t.marks.ruleWidth },
                        label: { formatter: 'current', position: 'end', color: t.text, fontSize: t.font.xs },
                      },
                    ]
                  : []),
              ],
            },
          },
        ],
      })}
    />
  )
}
