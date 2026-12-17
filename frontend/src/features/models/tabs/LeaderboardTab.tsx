import { useMemo, useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import { marks } from '@/components/charts/helpers'
import { Badge } from '@/components/ui/Badge'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Segmented } from '@/components/ui/Tabs'
import { fmt } from '@/lib/format'
import type { LeaderboardRow, MetricKey, Models } from '@/types/results'

const METRICS: { value: MetricKey; label: string; lowerIsBetter?: boolean; help: string }[] = [
  { value: 'roc_auc', label: 'ROC-AUC', help: 'Probability a random defaulter is ranked above a random good borrower.' },
  { value: 'pr_auc', label: 'PR-AUC', help: 'Average precision: ranking quality focused on the minority (default) class.' },
  { value: 'ks', label: 'KS', help: 'Largest gap between the score distributions of defaulters and good borrowers.' },
  { value: 'log_loss', label: 'Log loss', lowerIsBetter: true, help: 'Penalises confident wrong probabilities: probability quality.' },
  { value: 'brier', label: 'Brier', lowerIsBetter: true, help: 'Mean squared error of the probabilities: probability quality.' },
]

export function LeaderboardTab({ models, final }: { models: Models; final: string }) {
  const [featureSet, setFeatureSet] = useState<'full' | 'applicant_only'>('full')
  const [metric, setMetric] = useState<MetricKey>('roc_auc')
  const spec = METRICS.find((m) => m.value === metric)!

  const rows = useMemo(() => models.leaderboard.filter((r) => r.feature_set === featureSet), [models, featureSet])
  const chartRows = useMemo(
    () => rows.filter((r) => !r.model.startsWith('Dummy')).sort((a, b) => (spec.lowerIsBetter ? b[metric] - a[metric] : a[metric] - b[metric])),
    [rows, metric, spec],
  )

  const columns: Column<LeaderboardRow>[] = [
    {
      key: 'model',
      header: 'Model',
      render: (r) => (
        <span className="inline-flex items-center gap-2 font-medium">
          {r.model}
          {r.model === final && <Badge tone="accent">final</Badge>}
        </span>
      ),
    },
    ...METRICS.map((m) => ({
      key: m.value,
      header: m.label,
      align: 'right' as const,
      render: (r: LeaderboardRow) => (
        <span title={`± ${fmt.num(r[`${m.value}_std` as keyof LeaderboardRow] as number, 4)} across folds`}>{fmt.num(r[m.value], 4)}</span>
      ),
    })),
    { key: 'overfit_gap', header: 'Overfit gap', align: 'right', render: (r) => fmt.num(r.overfit_gap, 3) },
    { key: 'fit_time_s', header: 'Fit (s)', align: 'right', render: (r) => fmt.num(r.fit_time_s, 2) },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          ariaLabel="Feature set"
          items={[
            { value: 'full', label: 'Full features' },
            { value: 'applicant_only', label: 'Applicant-only' },
          ]}
          value={featureSet}
          onChange={setFeatureSet}
        />
        <p className="text-xs text-muted">
          {featureSet === 'full' ? 'All 11 inputs, including the lender-assigned grade and interest rate.' : 'Without loan grade and interest rate: what the applicant alone reveals.'}
        </p>
      </div>

      <Card>
        <CardHeader
          title={`${spec.label} by model`}
          description={`${spec.help} Mean over the 5 shared folds; whiskers show ± 1 standard deviation.`}
          action={<Segmented ariaLabel="Metric" size="sm" items={METRICS.map((m) => ({ value: m.value, label: m.label }))} value={metric} onChange={setMetric} />}
        />
        <CardBody>
          <EChart
            height={Math.max(320, chartRows.length * 28)}
            ariaLabel={`Bar chart of ${spec.label} per model`}
            deps={[chartRows, metric]}
            option={(t) => {
              const vals = chartRows.map((r) => r[metric])
              const lo = Math.min(...vals)
              const hi = Math.max(...vals)
              const pad = (hi - lo) * 0.15
              return {
                grid: { left: 8, right: 56, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: {
                  trigger: 'item',
                  formatter: (p: { dataIndex: number }) => {
                    const r = chartRows[p.dataIndex]
                    return `<b>${r.model}</b><br/>${spec.label} ${r[metric].toFixed(4)} ± ${(r[`${metric}_std` as keyof LeaderboardRow] as number).toFixed(4)}`
                  },
                },
                xAxis: { type: 'value', min: Math.max(0, +(lo - pad).toFixed(3)), max: +(hi + pad).toFixed(3), axisLabel: { formatter: (v: number) => v.toFixed(3) } },
                yAxis: { type: 'category', data: chartRows.map((r) => r.model), axisLabel: { fontSize: 11 } },
                series: [
                  {
                    type: 'bar',
                    barMaxWidth: 16,
                    data: chartRows.map((r) => ({
                      value: r[metric],
                      itemStyle: { color: r.model === final ? t.accent : t.series[0], opacity: r.model === final ? 1 : 0.6, borderRadius: marks.barRadiusH },
                    })),
                    label: { show: true, position: 'right', color: t.textMuted, fontSize: 10, formatter: (p: { value: number }) => p.value.toFixed(3) },
                  },
                ],
              }
            }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Full results table" description="Click a column to sort. Overfit gap = training-fold ROC-AUC minus validation ROC-AUC." />
        <CardBody>
          <DataTable rows={rows} columns={columns} rowKey={(r) => r.model} initialSort={{ key: 'roc_auc', desc: true }} highlight={(r) => r.model === final} caption="Cross-validated results" />
        </CardBody>
      </Card>

      <Callout kind="why" title="Why not accuracy, and why log loss and Brier too?">
        With 78% good borrowers, predicting &ldquo;no default&rdquo; for everyone is 78% accurate and useless. Ranking metrics (ROC-AUC,
        PR-AUC, KS) say whether the model puts risky applicants first; <strong>log loss</strong> (cross-entropy) and{' '}
        <strong>Brier</strong> say whether the probabilities themselves can be trusted, which matters because the threshold and any
        expected-loss calculation use them directly. Precision, recall and F1 only exist once a threshold is chosen, so they appear in
        the Threshold tab.
      </Callout>
    </div>
  )
}
