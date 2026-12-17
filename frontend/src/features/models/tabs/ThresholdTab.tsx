import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { EChart } from '@/components/charts/EChart'
import { sequentialSteps, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { Button } from '@/components/ui/Button'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { fmt } from '@/lib/format'
import type { Models, ThresholdRow } from '@/types/results'
import { ConfusionMatrix } from '../components/ConfusionMatrix'

const COST_RATIOS = [1, 2, 3, 5, 7, 10] as const

export function ThresholdTab({ models }: { models: Models }) {
  const th = models.threshold
  const [value, setValue] = useState(th.chosen)
  const row = useMemo(
    () => th.table.reduce((best, r) => (Math.abs(r.threshold - value) < Math.abs(best.threshold - value) ? r : best), th.table[0]),
    [th.table, value],
  )
  const chosenRow = th.table.find((r) => r.threshold === th.chosen)!
  const benchRow = th.benchmark_table.find((r) => r.threshold === th.benchmark_chosen)!
  const sliderPct = ((value - 0.01) / 0.98) * 100

  return (
    <div className="space-y-6">
      <Callout kind="why" title="The model gives a probability; the business needs a yes or no">
        A missed default costs the lost principal (LGD {fmt.pct(th.lgd, 0)}); declining a good applicant costs the interest margin (
        {fmt.pct(th.interest_margin, 1)}). That makes a missed default about <strong>{th.cost_ratio}× more expensive</strong> than a false
        decline, so the cut-off sits far below the 0.5 default and below the F1-optimal {th.f1_best}. All numbers here are out-of-fold
        predictions on the training set; the test set was not used to choose the threshold.
      </Callout>

      <Card>
        <CardHeader
          title="Try a threshold"
          description="Applicants with predicted default probability at or above the threshold are declined."
          action={
            <Button variant="ghost" size="sm" onClick={() => setValue(th.chosen)} disabled={value === th.chosen}>
              <RotateCcw className="size-3.5" /> Reset to {th.chosen}
            </Button>
          }
        />
        <CardBody className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor="threshold" className="text-sm font-medium text-muted">
                Decline if P(default) ≥
              </label>
              <span className="font-mono text-2xl font-bold text-text tabular">{row.threshold.toFixed(2)}</span>
            </div>
            <input
              id="threshold"
              type="range"
              min={0.01}
              max={0.99}
              step={0.01}
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="range"
              style={{ ['--range-fill' as string]: `${sliderPct}%` }}
            />
            <div className="flex justify-between text-caption text-faint">
              <span>0.01 · decline almost everyone</span>
              <span>0.99 · approve almost everyone</span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-major-minor">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: 'Recall (defaults caught)', v: fmt.pct(row.recall), d: row.recall - chosenRow.recall, pct: true },
                { label: 'Precision', v: fmt.pct(row.precision), d: row.precision - chosenRow.precision, pct: true },
                { label: 'F1', v: fmt.num(row.f1, 3), d: row.f1 - chosenRow.f1 },
                { label: 'Declined share', v: fmt.pct(row.declined_share), d: row.declined_share - chosenRow.declined_share, pct: true, neutral: true },
                { label: 'Cost per applicant', v: fmt.num(row.cost, 3), d: row.cost - chosenRow.cost, lowerBetter: true },
                { label: 'vs benchmark cost', v: fmt.num(benchRow.cost, 3), sub: `LogReg at ${th.benchmark_chosen}` },
              ].map((s) => {
                const better = s.d == null || s.neutral ? null : s.lowerBetter ? s.d < 0 : s.d > 0
                return (
                  <div key={s.label} className="rounded-md border border-border bg-surface-2/40 p-3">
                    <p className="text-caption text-muted">{s.label}</p>
                    <p className="mt-1 text-lg font-bold text-text tabular">{s.v}</p>
                    <p className="text-caption text-faint tabular">
                      {s.sub ??
                        (Math.abs(s.d!) < 1e-9
                          ? 'chosen value'
                          : <span className={better == null ? '' : better ? 'text-good' : 'text-bad'}>
                              {s.pct ? `${s.d! > 0 ? '+' : ''}${(s.d! * 100).toFixed(1)} pts` : fmt.signed(s.d!, 3)} vs {th.chosen}
                            </span>)}
                    </p>
                  </div>
                )
              })}
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-muted">
                Out-of-fold outcomes at {row.threshold.toFixed(2)} ({fmt.int(row.TN + row.FP + row.FN + row.TP)} training applicants)
              </p>
              <ConfusionMatrix TN={row.TN} FP={row.FP} FN={row.FN} TP={row.TP} />
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Precision, recall and decline rate" description="Lowering the threshold catches more defaults but declines more applicants." />
          <CardBody>
            <EChart
              height={320}
              deps={[row.threshold]}
              ariaLabel="Line chart of precision, recall, F1 and declined share by threshold"
              option={(t) => ({
                legend: { data: ['Recall', 'Precision', 'F1', 'Declined share'] },
                grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: { trigger: 'axis', valueFormatter: (v: number) => fmt.pct(v) },
                xAxis: { type: 'value', min: 0, max: 1, name: 'Threshold', nameLocation: 'middle', nameGap: 26 },
                yAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: (v: number) => fmt.pct(v, 0) } },
                series: [
                  ...(['recall', 'precision', 'f1', 'declined_share'] as const).map((k, i) => ({
                    name: ['Recall', 'Precision', 'F1', 'Declined share'][i],
                    type: 'line',
                    showSymbol: false,
                    lineStyle: { width: t.marks.lineWidth, type: k === 'declined_share' ? 'dashed' : 'solid' },
                    itemStyle: { color: t.series[i] },
                    data: th.table.map((r) => [r.threshold, r[k]]),
                  })),
                  {
                    type: 'line',
                    data: [],
                    markLine: {
                      silent: true,
                      symbol: 'none',
                      lineStyle: { color: t.text, width: t.marks.ruleWidth },
                      label: { formatter: row.threshold.toFixed(2), color: t.text },
                      data: [{ xAxis: row.threshold }],
                    },
                  },
                ],
              })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Expected cost by cost ratio"
            description="Each line is one assumption about how much worse a missed default is than a false decline. Dots mark each line's minimum."
          />
          <CardBody>
            <EChart
              height={320}
              deps={[row.threshold]}
              ariaLabel="Line chart of expected cost per applicant by threshold for several cost ratios"
              option={(t) => {
                const colors = sequentialSteps(t, COST_RATIOS.length)
                return {
                  legend: { data: COST_RATIOS.map((c) => `${c}:1`) },
                  grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                  tooltip: {
                    trigger: 'axis',
                    formatter: (ps: { seriesName: string; color: string; value: [number, number] }[]) =>
                      tooltipTitle(`Threshold ${ps[0].value[0].toFixed(2)}`) +
                      ps.map((p) => tooltipRow(p.color, p.seriesName, p.value[1].toFixed(3))).join(''),
                  },
                  xAxis: { type: 'value', min: 0, max: 1, name: 'Threshold', nameLocation: 'middle', nameGap: 26 },
                  yAxis: { type: 'value', name: 'Cost per applicant', nameLocation: 'middle', nameGap: 40, min: 0 },
                  series: COST_RATIOS.map((c, i) => {
                    const data = th.table.map((r: ThresholdRow) => [r.threshold, r[`cost_${c}`]] as [number, number])
                    const best = data.reduce((a, b) => (b[1] < a[1] ? b : a))
                    return {
                      name: `${c}:1`,
                      type: 'line',
                      showSymbol: false,
                      lineStyle: { width: c === th.cost_ratio ? 3 : t.marks.lineWidth },
                      itemStyle: { color: colors[i] },
                      data,
                      markPoint: {
                        symbol: 'circle',
                        symbolSize: t.marks.symbolSize + 2,
                        itemStyle: { color: colors[i], borderColor: t.surface, borderWidth: t.marks.ringWidth },
                        label: { show: false },
                        data: [{ coord: best }],
                      },
                      ...(i === 0 && {
                        markLine: {
                          silent: true,
                          symbol: 'none',
                          lineStyle: { color: t.text, width: t.marks.ruleWidth },
                          label: { show: false },
                          data: [{ xAxis: row.threshold }],
                        },
                      }),
                    }
                  }),
                }
              }}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="How the chosen threshold depends on the cost ratio"
          description="The cost-minimising threshold for each assumption. The project uses 5:1, derived from LGD and interest margin."
        />
        <CardBody>
          <DataTable
            rows={th.sensitivity}
            rowKey={(r) => String(r['FN cost / FP cost'])}
            highlight={(r) => r['FN cost / FP cost'] === th.cost_ratio}
            caption="Threshold sensitivity to cost ratio"
            columns={[
              { key: 'FN cost / FP cost', header: 'FN : FP cost', render: (r) => `${r['FN cost / FP cost']} : 1` },
              { key: 'threshold', header: 'Best threshold', align: 'right', render: (r) => r.threshold.toFixed(2) },
              { key: 'recall', header: 'Recall', align: 'right', render: (r) => fmt.pct(r.recall) },
              { key: 'precision', header: 'Precision', align: 'right', render: (r) => fmt.pct(r.precision) },
              { key: 'f1', header: 'F1', align: 'right', render: (r) => fmt.num(r.f1, 3) },
              { key: 'declined_share', header: 'Declined', align: 'right', render: (r) => fmt.pct(r.declined_share) },
            ]}
          />
        </CardBody>
      </Card>
    </div>
  )
}
