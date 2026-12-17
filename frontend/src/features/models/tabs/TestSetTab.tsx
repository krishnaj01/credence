import { useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import { modelColor, pct, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { StatCard } from '@/components/ui/StatCard'
import { Segmented } from '@/components/ui/Tabs'
import { featureName, fmt, titleCase } from '@/lib/format'
import type { Evaluation, Overview } from '@/types/results'
import { ConfusionMatrix } from '../components/ConfusionMatrix'

const METRIC_LABEL: Record<string, string> = { roc_auc: 'ROC-AUC', pr_auc: 'PR-AUC', ks: 'KS', log_loss: 'Log loss', brier: 'Brier', cost: 'Cost / applicant' }

export function TestSetTab({ evaluation: E, overview }: { evaluation: Evaluation; overview: Overview }) {
  const final = overview.final_model
  const bench = overview.benchmark_model
  const [segment, setSegment] = useState<string>('loan_grade')
  const [gainsModel, setGainsModel] = useState(final)
  const ci = E.ci.filter((r) => r.model === final)
  const finalTest = E.decisions.find((d) => d.model === final && d.source === 'test')!
  const benchTest = E.decisions.find((d) => d.model === bench && d.source === 'test')!
  const auc = overview.test.roc_auc_ci

  return (
    <div className="space-y-6">
      <Callout kind="info" title="Touched once, at the very end">
        The {fmt.int(E.test_rows)} test applicants ({fmt.pct(E.test_default_rate)} defaults) were split off before any analysis and scored a
        single time with the final model and threshold. Nothing on this tab fed back into a modelling choice.
      </Callout>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Test ROC-AUC" value={fmt.num(overview.test.final.roc_auc, 3)} sub={`95% CI ${fmt.num(auc['2.5%'], 3)}–${fmt.num(auc['97.5%'], 3)} · CV ${fmt.num(overview.test.final_cv.roc_auc, 3)}`} />
        <StatCard label="Defaults caught" value={fmt.pct(finalTest.recall)} sub={`Benchmark ${fmt.pct(benchTest.recall)}`} />
        <StatCard label="Applicants declined" value={fmt.pct(finalTest.declined_share)} sub={`Benchmark ${fmt.pct(benchTest.declined_share)}`} />
        <StatCard
          label="Cost per applicant"
          value={fmt.num(finalTest.cost, 3)}
          sub={`${fmt.pct(1 - finalTest.cost / benchTest.cost, 0)} below the benchmark (${fmt.num(benchTest.cost, 3)})`}
        />
      </div>

      <div className="grid gap-6 xl:grid-major-minor">
        <Card>
          <CardHeader title="Cross-validation vs test" description="Test scores land within 0.01 of cross-validation for both models: the choices made on the folds carried over to unseen data." />
          <CardBody>
            <DataTable
              rows={E.comparison}
              rowKey={(r) => `${r.model}-${r.split}`}
              dense
              highlight={(r) => r.model === final && r.split === 'test'}
              caption="CV versus test metrics"
              columns={[
                { key: 'model', header: 'Model', render: (r) => (r.model === bench ? 'LogReg benchmark' : r.model) },
                { key: 'split', header: 'Split' },
                ...(['roc_auc', 'pr_auc', 'brier'] as const).map((k) => ({
                  key: k,
                  header: METRIC_LABEL[k],
                  align: 'right' as const,
                  render: (r: (typeof E.comparison)[number]) => fmt.num(r[k], 4),
                })),
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Bootstrap 95% intervals (final model)" description="1,000 resamples of the test set." />
          <CardBody>
            <DataTable
              rows={ci}
              rowKey={(r) => r.metric}
              dense
              caption="Bootstrap confidence intervals"
              columns={[
                { key: 'metric', header: 'Metric', render: (r) => METRIC_LABEL[r.metric] ?? r.metric },
                { key: '2.5%', header: '2.5%', align: 'right', render: (r) => fmt.num(r['2.5%'], 4) },
                { key: 'median', header: 'Median', align: 'right', render: (r) => fmt.num(r.median, 4) },
                { key: '97.5%', header: '97.5%', align: 'right', render: (r) => fmt.num(r['97.5%'], 4) },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {[final, bench].map((m) => {
          const c = E.confusion[m]
          return (
            <Card key={m}>
              <CardHeader title={m} description={`Decisions on the test set at threshold ${c.threshold}.`} />
              <CardBody>
                <ConfusionMatrix TN={c.TN} FP={c.FP} FN={c.FN} TP={c.TP} />
              </CardBody>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Calibration on the test set"
            description={`Predicted vs observed default rate by decile. ECE: ${E.calibration[final].ece.toFixed(4)} (final) vs ${E.calibration[bench].ece.toFixed(4)} (benchmark).`}
          />
          <CardBody>
            <EChart
              height={320}
              ariaLabel="Reliability diagram on the test set"
              option={(t) => ({
                legend: { data: [final, bench] },
                grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: {
                  trigger: 'item',
                  formatter: (p: { seriesName: string; color: string; value: [number, number] }) =>
                    tooltipTitle(p.seriesName) + tooltipRow(p.color, 'Predicted', pct(p.value[0], 1)) + tooltipRow(p.color, 'Observed', pct(p.value[1], 1)),
                },
                xAxis: { type: 'value', min: 0, max: 1, name: 'Predicted', nameLocation: 'middle', nameGap: 26, axisLabel: { formatter: (v: number) => pct(v) } },
                yAxis: { type: 'value', min: 0, max: 1, name: 'Observed', nameLocation: 'middle', nameGap: 44, axisLabel: { formatter: (v: number) => pct(v) } },
                series: [
                  { type: 'line', silent: true, symbol: 'none', lineStyle: { color: t.neutral, type: 'dashed', width: t.marks.ruleWidth }, data: [[0, 0], [1, 1]], tooltip: { show: false } },
                  ...[final, bench].map((m) => ({
                    name: m,
                    type: 'line',
                    symbolSize: t.marks.symbolSize,
                    lineStyle: { width: t.marks.lineWidth },
                    itemStyle: { color: modelColor(t, m), borderColor: t.surface, borderWidth: t.marks.ringWidth },
                    data: E.calibration[m].predicted.map((x, i) => [x, E.calibration[m].actual[i]]),
                  })),
                ],
              })}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Recall, precision and false declines by segment"
            description="Is the model equally useful across groups? False-decline rate = share of good applicants in the segment who were declined."
            action={
              <Segmented
                size="sm"
                ariaLabel="Segment"
                value={segment}
                onChange={setSegment}
                items={Object.keys(E.segments).map((k) => ({ value: k, label: featureName(k) }))}
              />
            }
          />
          <CardBody>
            <EChart
              height={320}
              deps={[segment]}
              ariaLabel={`Bar chart of recall and false decline rate by ${featureName(segment)}`}
              option={(t) => {
                const rows = E.segments[segment]
                return {
                  legend: { data: ['Recall', 'False-decline rate', 'Default rate'] },
                  grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                  tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (ps: { dataIndex: number; color: string; seriesName: string; value: number | null }[]) =>
                      tooltipTitle(`${titleCase(rows[ps[0].dataIndex].segment)} · ${fmt.int(rows[ps[0].dataIndex].applicants)} applicants`) +
                      ps.map((p) => tooltipRow(p.color, p.seriesName, p.value == null ? '–' : fmt.pct(p.value))).join(''),
                  },
                  xAxis: { type: 'category', data: rows.map((r) => titleCase(r.segment)), axisLabel: { interval: 0, rotate: rows.length > 5 ? 20 : 0 } },
                  yAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: (v: number) => pct(v) } },
                  series: [
                    { key: 'recall', name: 'Recall', color: t.series[0] },
                    { key: 'false_decline_rate', name: 'False-decline rate', color: t.series[1] },
                    { key: 'default_rate', name: 'Default rate', color: t.neutral },
                  ].map((s) => ({
                    name: s.name,
                    type: 'bar',
                    barMaxWidth: t.marks.bar.sm,
                    barGap: t.marks.barGapTight,
                    itemStyle: { color: s.color, borderRadius: t.marks.barRadiusV },
                    data: rows.map((r) => r[s.key as 'recall']),
                  })),
                }
              }}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Gains table"
          description="Applicants sorted by predicted risk and cut into deciles. The riskiest 10% hold almost half of all defaults."
          action={
            <Segmented
              size="sm"
              ariaLabel="Model"
              value={gainsModel}
              onChange={setGainsModel}
              items={[final, bench].map((m) => ({ value: m, label: m === bench ? 'Benchmark' : m }))}
            />
          }
        />
        <CardBody>
          <DataTable
            rows={E.gains[gainsModel]}
            rowKey={(r) => String(r.decile)}
            dense
            caption="Gains table by risk decile"
            columns={[
              { key: 'decile', header: 'Decile', render: (r) => `${r.decile}${r.decile === 1 ? ' (riskiest)' : ''}` },
              { key: 'applicants', header: 'Applicants', align: 'right', render: (r) => fmt.int(r.applicants) },
              { key: 'defaults', header: 'Defaults', align: 'right', render: (r) => fmt.int(r.defaults) },
              { key: 'default_rate', header: 'Default rate', align: 'right', render: (r) => fmt.pct(r.default_rate) },
              { key: 'min_score', header: 'Min score', align: 'right', render: (r) => fmt.num(r.min_score, 3) },
              { key: 'cum_pct_of_defaults', header: 'Cum. % of defaults', align: 'right', render: (r) => fmt.pct(r.cum_pct_of_defaults) },
              { key: 'lift', header: 'Lift', align: 'right', render: (r) => `${r.lift.toFixed(2)}×` },
            ]}
          />
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-major-minor">
        <Card>
          <CardHeader title="Who are the errors?" description="Profile of each outcome group at the chosen threshold." />
          <CardBody>
            <DataTable
              rows={E.outcome_profile}
              rowKey={(r) => String(r.outcome)}
              dense
              caption="Outcome profiles"
              columns={[
                { key: 'outcome', header: 'Outcome', render: (r) => String(r.outcome).split(':')[0] + ' · ' + String(r.outcome).split(': ')[1] },
                { key: 'applicants', header: 'n', align: 'right', render: (r) => fmt.int(r.applicants as number) },
                { key: 'median_income', header: 'Income', align: 'right', render: (r) => fmt.money(r.median_income as number) },
                { key: 'renter_share', header: 'Renters', align: 'right', render: (r) => fmt.pct(r.renter_share as number, 0) },
                { key: 'grade_D_to_G_share', header: 'Grade D–G', align: 'right', render: (r) => fmt.pct(r.grade_D_to_G_share as number, 0) },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Why defaults were missed"
            description="Mean SHAP push for missed defaults (FN) vs caught ones (TP). Missed defaults look affordable, well graded and well paid: the opposite of the caught ones."
          />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Grouped bar chart of mean SHAP for missed and caught defaults"
              option={(t) => {
                const rows = E.mean_push.slice(0, 8)
                return {
                  legend: { data: ['FN: default missed', 'TP: default caught'] },
                  grid: { left: 8, right: 16, top: 36, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => fmt.signed(v, 3) },
                  xAxis: { type: 'value', name: 'mean SHAP', nameLocation: 'middle', nameGap: 24 },
                  yAxis: { type: 'category', inverse: true, data: rows.map((r) => featureName(r.feature)) },
                  series: ['FN: default missed', 'TP: default caught'].map((k, i) => ({
                    name: k,
                    type: 'bar',
                    barMaxWidth: t.marks.bar.xs,
                    barGap: t.marks.barGap,
                    itemStyle: { color: t.series[i === 0 ? 1 : 0], borderRadius: t.marks.barRadius },
                    data: rows.map((r) => r[k]),
                  })),
                }
              }}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="The most confident misses" description="Defaults the model rated safest. Nothing in their application suggested risk." />
        <CardBody>
          <DataTable
            rows={E.confident_misses}
            rowKey={(_, i) => String(i)}
            dense
            caption="Most confident missed defaults"
            columns={[
              { key: 'prob', header: 'P(default)', align: 'right', render: (r) => fmt.pct(r.prob as number, 2) },
              { key: 'person_age', header: 'Age', align: 'right' },
              { key: 'person_income', header: 'Income', align: 'right', render: (r) => fmt.money(r.person_income as number) },
              { key: 'loan_amnt', header: 'Loan', align: 'right', render: (r) => fmt.money(r.loan_amnt as number) },
              { key: 'loan_grade', header: 'Grade' },
              { key: 'person_home_ownership', header: 'Home', render: (r) => titleCase(String(r.person_home_ownership)) },
              { key: 'loan_intent', header: 'Purpose', render: (r) => titleCase(String(r.loan_intent)) },
              { key: 'looked_safe_because', header: 'Looked safe because', sortable: false },
            ]}
          />
        </CardBody>
      </Card>
    </div>
  )
}
