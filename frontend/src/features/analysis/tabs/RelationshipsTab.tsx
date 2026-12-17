import { EChart } from '@/components/charts/EChart'
import { marks } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { Badge } from '@/components/ui/Badge'
import { featureName, fmt } from '@/lib/format'
import type { Analysis } from '@/types/results'
import { heatmapOption } from '../charts'

export function RelationshipsTab({ analysis }: { analysis: Analysis }) {
  const labels = analysis.spearman.labels.map(featureName)
  const vif = Object.entries(analysis.vif).map(([feature, value]) => ({ feature, value }))

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Spearman correlation" description="Rank correlation between numeric features. Blue is negative, red positive, grey none." />
          <CardBody>
            <EChart
              height={400}
              ariaLabel="Spearman correlation heatmap of numeric features"
              option={(t) => heatmapOption(t, labels, labels, analysis.spearman.values, { diverging: true, format: (v) => v.toFixed(2) })}
            />
          </CardBody>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Variance inflation factor" description="How well each feature is predicted by the others. Above 5 signals strong redundancy." />
          <CardBody className="space-y-4">
            <DataTable
              rows={vif}
              rowKey={(r) => r.feature}
              dense
              caption="Variance inflation factors"
              initialSort={{ key: 'value', desc: true }}
              columns={[
                { key: 'feature', header: 'Feature', render: (r) => featureName(r.feature) },
                {
                  key: 'value',
                  header: 'VIF',
                  align: 'right',
                  render: (r) => (
                    <span className="inline-flex items-center gap-2">
                      {r.value > 5 && <Badge tone="warn">high</Badge>}
                      {r.value.toFixed(2)}
                    </span>
                  ),
                },
              ]}
            />
            <Callout kind="info">Age and credit-history length move together (Spearman 0.81), as do loan amount and loan % of income (0.66). No VIF exceeds 5, so the redundancy is moderate; regularization handles it for linear models and trees don't mind.</Callout>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Default rate: home ownership × grade" description="In grades A–F renters default more than owners and mortgage holders (grade D: 74% vs 6% for owners), so the two features add information rather than overlap. OTHER is a tiny group." />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Heatmap of default rate by home ownership and loan grade"
              option={(t) => heatmapOption(t, analysis.home_grade_rate.rows, analysis.home_grade_rate.cols, analysis.home_grade_rate.values, { xName: 'loan grade' })}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Interest rate is set by grade" description="Rate ranges per grade barely overlap, so the two lender-assigned features carry nearly the same information." />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Box plot of interest rate per loan grade"
              option={(t) => ({
                grid: { left: 8, right: 16, top: 16, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: {
                  trigger: 'item',
                  formatter: (p: { name: string; value: number[] }) =>
                    `<b>Grade ${p.name}</b><br/>min ${p.value[1]}% · median ${p.value[3]}% · max ${p.value[5]}%`,
                },
                xAxis: { type: 'category', data: analysis.grade_rate_box.map((r) => r.grade) },
                yAxis: { type: 'value', name: 'Interest rate %', nameLocation: 'middle', nameGap: 36, min: 4 },
                series: [
                  {
                    type: 'boxplot',
                    boxWidth: [10, 26],
                    itemStyle: { color: t.series[0], borderColor: t.series[0], opacity: 0.85 },
                    data: analysis.grade_rate_box.map((r) => [r.min, r['25%'], r['50%'], r['75%'], r.max]),
                  },
                ],
              })}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Exploratory PCA" description="Variance explained by each principal component of the standardized numeric features." />
        <CardBody>
          <EChart
            height={260}
            ariaLabel="Bar chart of variance explained per principal component"
            option={(t) => ({
              grid: { left: 8, right: 16, top: 24, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
              tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => fmt.pct(v, 1) },
              xAxis: { type: 'category', data: analysis.pca.map((p) => p.component) },
              yAxis: { type: 'value', max: 1, axisLabel: { formatter: (v: number) => fmt.pct(v, 0) } },
              series: [
                { name: 'Per component', type: 'bar', barMaxWidth: marks.barMaxWidth, itemStyle: { color: t.series[0], borderRadius: marks.barRadiusV }, data: analysis.pca.map((p) => p.explained_var) },
                {
                  name: 'Cumulative',
                  type: 'line',
                  symbolSize: marks.symbolSize,
                  lineStyle: { width: marks.lineWidth, color: t.series[1] },
                  itemStyle: { color: t.series[1] },
                  data: analysis.pca.map((p) => p.cumulative),
                },
              ],
              legend: { data: ['Per component', 'Cumulative'] },
            })}
          />
          <Callout kind="why" className="mt-4">
            Variance is spread across many components, and the components that explain the most variance are not the ones that separate
            defaulters best. That is why PCA hurt the logistic regression in phase 5.
          </Callout>
        </CardBody>
      </Card>
    </div>
  )
}
