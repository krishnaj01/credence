import { EChart } from '@/components/charts/EChart'
import { marks } from '@/components/charts/helpers'
import type { LeaderboardRow } from '@/types/results'

const EXCLUDE = /Dummy|only/

export function LeaderboardMiniChart({ rows, highlight }: { rows: LeaderboardRow[]; highlight: string }) {
  const data = rows
    .filter((r) => r.feature_set === 'full' && !EXCLUDE.test(r.model))
    .sort((a, b) => a.roc_auc - b.roc_auc)

  return (
    <EChart
      height={Math.max(300, data.length * 26)}
      ariaLabel="Horizontal bar chart of cross-validated ROC-AUC per model"
      deps={[data, highlight]}
      option={(t) => ({
        grid: { left: 8, right: 48, top: 4, bottom: 4, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: {
          trigger: 'item',
          formatter: (p: { name: string; value: number; dataIndex: number }) =>
            `<b>${p.name}</b><br/>ROC-AUC ${p.value.toFixed(4)} ± ${data[p.dataIndex].roc_auc_std.toFixed(4)}`,
        },
        xAxis: { type: 'value', min: 0.85, max: 0.95, interval: 0.025, axisLabel: { formatter: (v: number) => v.toFixed(3) } },
        yAxis: { type: 'category', data: data.map((d) => d.model), axisLabel: { color: t.textMuted, fontSize: 11 } },
        series: [
          {
            type: 'bar',
            barMaxWidth: 16,
            data: data.map((d) => ({
              value: d.roc_auc,
              itemStyle: { color: d.model === highlight ? t.accent : t.series[0], opacity: d.model === highlight ? 1 : 0.55, borderRadius: marks.barRadiusH },
            })),
            label: {
              show: true,
              position: 'right',
              color: t.textMuted,
              fontSize: 11,
              formatter: (p: { value: number }) => p.value.toFixed(3),
            },
          },
        ],
      })}
    />
  )
}
