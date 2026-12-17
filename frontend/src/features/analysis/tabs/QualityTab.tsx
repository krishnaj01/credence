import { Copy, Scale, SearchX, Trash2 } from 'lucide-react'
import { EChart } from '@/components/charts/EChart'
import { marks } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { StatCard } from '@/components/ui/StatCard'
import { featureName, fmt } from '@/lib/format'
import type { Analysis, Overview } from '@/types/results'

export function QualityTab({ analysis, overview }: { analysis: Analysis; overview: Overview }) {
  const total = analysis.target.repaid + analysis.target.default
  const removed = overview.dataset.rows - overview.dataset.clean_rows
  const violations = Object.entries(analysis.rule_violations).map(([rule, n]) => ({ rule, n }))

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Class balance" icon={Scale} value={fmt.pct(analysis.target.default / total)} sub={`defaults · ${fmt.int(analysis.target.repaid)} repaid vs ${fmt.int(analysis.target.default)} defaulted`} />
        <StatCard label="Exact duplicates" icon={Copy} value={fmt.int(analysis.duplicates)} sub="dropped before the split so no row is in both train and test" />
        <StatCard label="Rows removed" icon={Trash2} value={fmt.int(removed)} sub={`${fmt.pct(removed / overview.dataset.rows, 2)} of the raw data`} />
        <StatCard label="Missing values" icon={SearchX} value={fmt.int(analysis.missing.reduce((s, m) => s + m.n_missing, 0))} sub="in two columns: employment length and interest rate" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Is missingness informative?" description="Chi-square test of missing-or-not against default. A small p-value means the gap is not chance." />
          <CardBody className="space-y-4">
            <DataTable
              rows={analysis.missing}
              rowKey={(r) => r.column}
              caption="Missing values and default rates"
              columns={[
                { key: 'column', header: 'Column', render: (r) => featureName(r.column) },
                { key: 'n_missing', header: 'Missing', align: 'right', render: (r) => `${fmt.int(r.n_missing)} (${r.pct_missing.toFixed(1)}%)` },
                { key: 'default_rate_missing', header: 'Default if missing', align: 'right', render: (r) => fmt.pct(r.default_rate_missing) },
                { key: 'default_rate_present', header: 'Default if present', align: 'right', render: (r) => fmt.pct(r.default_rate_present) },
                { key: 'p_value', header: 'p-value', align: 'right', render: (r) => fmt.pValue(r.p_value) },
              ]}
            />
            <Callout kind="tip">
              Missing <strong>employment length</strong> defaults far more often, so it is imputed <em>and</em> flagged
              (<code>emp_length_missing</code>). Missing <strong>interest rate</strong> looks random, so it is filled with the median rate
              of the same loan grade.
            </Callout>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Cleaning funnel" description="Each step is a documented domain rule, applied once before the train/test split." />
          <CardBody>
            <EChart
              height={260}
              ariaLabel="Bar chart of rows removed at each cleaning step"
              deps={[overview]}
              option={(t) => {
                const steps = overview.cleaning.slice(1)
                return {
                  grid: { left: 8, right: 40, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                  tooltip: { trigger: 'item', formatter: (p: { name: string; value: number }) => `<b>${p.name}</b><br/>${p.value} rows removed` },
                  xAxis: { type: 'value' },
                  yAxis: { type: 'category', inverse: true, data: steps.map((s) => s.step) },
                  series: [
                    {
                      type: 'bar',
                      barMaxWidth: 18,
                      itemStyle: { color: t.series[1], borderRadius: marks.barRadiusH },
                      data: steps.map((s) => s.rows_removed),
                      label: { show: true, position: 'right', color: t.textMuted, fontSize: 11 },
                    },
                  ],
                }
              }}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Domain rule violations (raw data)" description="Rows breaking a plausibility rule. Only the impossible ones were dropped; extreme-but-possible values (e.g. very high income) are kept and log-transformed." />
        <CardBody>
          <DataTable
            rows={violations}
            rowKey={(r) => r.rule}
            dense
            caption="Rule violations"
            initialSort={{ key: 'n', desc: true }}
            columns={[
              { key: 'rule', header: 'Rule', render: (r) => <code className="font-mono text-xs">{r.rule}</code> },
              { key: 'n', header: 'Rows', align: 'right', render: (r) => fmt.int(r.n) },
            ]}
          />
        </CardBody>
      </Card>
    </div>
  )
}
