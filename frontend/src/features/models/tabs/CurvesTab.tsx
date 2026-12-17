import { useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import type { ChartTokens } from '@/components/charts/chartTheme'
import { MODEL_ORDER, modelColor, pct, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { fmt } from '@/lib/format'
import type { Curve, Models } from '@/types/results'
import { ModelPicker } from '../components/ModelPicker'

function curveOption(
  t: ChartTokens,
  selected: string[],
  get: (m: string) => Curve,
  axes: { x: string; y: string },
  diagonal: [number, number][] | null,
  legendLabel: (m: string) => string = (m) => m,
) {
  return {
    legend: { data: selected.map(legendLabel), type: 'scroll' },
    grid: { left: 8, right: 16, top: 44, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
    tooltip: {
      trigger: 'axis',
      formatter: (ps: { seriesName: string; value: [number, number]; color: string }[]) =>
        tooltipTitle(`${axes.x} ${ps[0].value[0].toFixed(2)}`) + ps.map((p) => tooltipRow(p.color, p.seriesName, p.value[1].toFixed(3))).join(''),
    },
    xAxis: { type: 'value', min: 0, max: 1, name: axes.x, nameLocation: 'middle', nameGap: 26 },
    yAxis: { type: 'value', min: 0, max: 1, name: axes.y },
    series: [
      ...selected.map((m) => ({
        name: legendLabel(m),
        type: 'line',
        showSymbol: false,
        lineStyle: { width: t.marks.lineWidth },
        itemStyle: { color: modelColor(t, m) },
        data: get(m).x.map((x, i) => [x, get(m).y[i]]),
      })),
      ...(diagonal
        ? [{ name: 'reference', type: 'line', silent: true, symbol: 'none', lineStyle: { width: t.marks.ruleWidth, type: 'dashed', color: t.axis }, data: diagonal }]
        : []),
    ],
  }
}

export function CurvesTab({ models, baseRate }: { models: Models; baseRate: number }) {
  const available = MODEL_ORDER.filter((m) => models.roc[m])
  const [selected, setSelected] = useState<string[]>(['XGBoost (tuned)', 'LogReg (L2) + affordability', 'Random forest'])
  const shown = available.filter((m) => selected.includes(m))

  const summary = shown.map((m) => ({ model: m, auc: models.roc[m].auc, ece: models.calibration[m].ece }))

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Models to compare" description="Out-of-fold predictions from the same 5 folds. Each model keeps the same colour on every chart." />
        <CardBody>
          <ModelPicker models={available} selected={selected} onChange={setSelected} />
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="ROC curve" description="True positive rate against false positive rate across every threshold." />
          <CardBody>
            <EChart
              height={360}
              ariaLabel="ROC curves of the selected models"
              deps={[shown]}
              option={(t) => curveOption(t, shown, (m) => models.roc[m], { x: 'False positive rate', y: 'True positive rate' }, [[0, 0], [1, 1]], (m) => `${m} (${models.roc[m].auc.toFixed(3)})`)}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Precision–recall curve" description={`Focuses on the default class; a random model sits at the base rate (${pct(baseRate, 1)}).`} />
          <CardBody>
            <EChart
              height={360}
              ariaLabel="Precision-recall curves of the selected models"
              deps={[shown]}
              option={(t) => curveOption(t, shown, (m) => models.pr[m], { x: 'Recall', y: 'Precision' }, [[0, baseRate], [1, baseRate]])}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Reliability diagram" description="Mean predicted probability vs actual default rate in 10 quantile bins. On the diagonal = well calibrated." />
          <CardBody>
            <EChart
              height={360}
              ariaLabel="Reliability diagram of the selected models"
              deps={[shown]}
              option={(t) => ({
                ...curveOption(t, shown, (m) => ({ x: models.calibration[m].predicted, y: models.calibration[m].actual }), { x: 'Mean predicted', y: 'Actual default rate' }, [[0, 0], [1, 1]]),
                series: [
                  ...shown.map((m) => ({
                    name: m,
                    type: 'line',
                    symbolSize: t.marks.symbolSize,
                    lineStyle: { width: t.marks.lineWidth },
                    itemStyle: { color: modelColor(t, m), borderColor: t.surface, borderWidth: t.marks.ringWidth },
                    data: models.calibration[m].predicted.map((x, i) => [x, models.calibration[m].actual[i]]),
                  })),
                  { name: 'perfect', type: 'line', silent: true, symbol: 'none', lineStyle: { width: t.marks.ruleWidth, type: 'dashed', color: t.axis }, data: [[0, 0], [1, 1]] },
                ],
              })}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Cumulative gains" description="Share of all defaulters caught when declining the riskiest x% first." />
          <CardBody>
            <EChart
              height={360}
              ariaLabel="Cumulative gains curves of the selected models"
              deps={[shown]}
              option={(t) => ({
                ...curveOption(t, shown, (m) => ({ x: Array.from({ length: 11 }, (_, i) => i / 10), y: models.gains[m] }), { x: 'Share declined', y: 'Defaults caught' }, [[0, 0], [1, 1]]),
                xAxis: { type: 'value', min: 0, max: 1, name: 'Share declined', nameLocation: 'middle', nameGap: 26, axisLabel: { formatter: (v: number) => pct(v) } },
                yAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: (v: number) => pct(v) } },
              })}
            />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-aside">
        <Card>
          <CardHeader title="Summary of the selected models" />
          <CardBody>
            <DataTable
              rows={summary}
              rowKey={(r) => r.model}
              dense
              caption="Pooled out-of-fold ROC-AUC and calibration error"
              initialSort={{ key: 'auc', desc: true }}
              columns={[
                { key: 'model', header: 'Model' },
                { key: 'auc', header: 'Pooled OOF ROC-AUC', align: 'right', render: (r) => fmt.num(r.auc, 4) },
                { key: 'ece', header: 'ECE', align: 'right', render: (r) => fmt.num(r.ece, 4) },
              ]}
            />
          </CardBody>
        </Card>
        <Callout kind="tip">
          Boosting models are both the best rankers and the best calibrated (ECE ≈ 0.006). The random forest ranks well but its
          probabilities are squeezed towards the middle, which shows up as the worst calibration error.
        </Callout>
      </div>
    </div>
  )
}
