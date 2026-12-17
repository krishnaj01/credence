import { useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import { ShapWaterfall } from '@/components/charts/ShapWaterfall'
import { modelColor, signColor, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { Badge } from '@/components/ui/Badge'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { Segmented } from '@/components/ui/Tabs'
import { featureName, fmt, titleCase } from '@/lib/format'
import type { Interpretation } from '@/types/results'

const HOME_ORDER = ['RENT', 'MORTGAGE', 'OWN', 'OTHER'] as const
/** Deterministic jitter in [-0.5, 0.5) so the beeswarm is stable across renders. */
const jitter = (i: number) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 - 0.5

export function InterpretationTab({ interpretation: I }: { interpretation: Interpretation }) {
  const [category, setCategory] = useState<keyof typeof I.per_category>('loan_grade')
  const [exampleIdx, setExampleIdx] = useState('1')
  const [depMode, setDepMode] = useState<'lti_shap' | 'combined'>('combined')
  const shapRank = Object.entries(I.shap_mean_abs).sort((a, b) => b[1] - a[1])
  const bees = [...I.beeswarm].sort((a, b) => I.shap_mean_abs[b.feature] - I.shap_mean_abs[a.feature])
  const example = I.examples[Number(exampleIdx)]
  const [permA, permB] = I.permutation.models
  const permRows = [...I.permutation.rows].sort((a, b) => b[`${permA}|mean`] - a[`${permA}|mean`]).slice(0, 12)

  return (
    <div className="space-y-6">
      <Callout kind="why" title="Two lenses on the same question">
        <strong>SHAP</strong> splits each prediction into additive pushes in log-odds, so the reasons for a single decision add up exactly to
        its score. <strong>Permutation importance</strong> asks how much ROC-AUC drops when a feature is shuffled, which works for any model
        and lets the XGBoost model and the logistic benchmark be compared on equal terms.
      </Callout>

      <div className="grid gap-6 xl:grid-minor-major">
        <Card>
          <CardHeader title="Global importance (mean |SHAP|)" description="Average size of each feature's push, across the training set." />
          <CardBody>
            <EChart
              height={420}
              ariaLabel="Bar chart of mean absolute SHAP value per feature"
              option={(t) => ({
                grid: { left: 8, right: 40, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => v.toFixed(3) },
                xAxis: { type: 'value' },
                yAxis: { type: 'category', inverse: true, data: shapRank.map(([f]) => featureName(f)) },
                series: [
                  {
                    type: 'bar',
                    barMaxWidth: t.marks.bar.md,
                    itemStyle: { color: t.series[0], borderRadius: t.marks.barRadiusH },
                    label: { show: true, position: 'right', color: t.textMuted, fontSize: t.font.xs, formatter: (p: { value: number }) => p.value.toFixed(2) },
                    data: shapRank.map(([, v]) => v),
                  },
                ],
              })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="SHAP beeswarm"
            description="One dot per applicant (1,200 sampled). Right of zero pushes towards default; colour is the feature's value rank, low to high."
          />
          <CardBody>
            <EChart
              height={420}
              ariaLabel="Beeswarm scatter of SHAP values per feature coloured by feature value"
              option={(t) => ({
                grid: { left: 8, right: 64, top: 8, bottom: 28, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: {
                  trigger: 'item',
                  formatter: (p: { value: [number, number, number] }) =>
                    tooltipTitle(featureName(bees[Math.round(p.value[1])].feature)) +
                    tooltipRow(signColor(t, p.value[0]), 'SHAP', fmt.signed(p.value[0], 3)) +
                    tooltipRow(t.neutral, 'Value percentile', fmt.pct(p.value[2], 0)),
                },
                visualMap: {
                  type: 'continuous',
                  dimension: 2,
                  min: 0,
                  max: 1,
                  orient: 'vertical',
                  right: 0,
                  top: 'middle',
                  itemHeight: t.marks.colorbarLength,
                  itemWidth: t.marks.legendSwatch,
                  text: ['High', 'Low'],
                  textStyle: { color: t.textMuted, fontSize: t.font.xs },
                  calculable: false,
                  inRange: { color: [t.divergingNeg, t.divergingMid, t.divergingPos] },
                },
                xAxis: { type: 'value', name: 'SHAP (log-odds)', nameLocation: 'middle', nameGap: 24 },
                yAxis: {
                  type: 'value',
                  inverse: true,
                  min: -0.5,
                  max: bees.length - 0.5,
                  splitLine: { show: false },
                  axisTick: { show: false },
                  axisLabel: { customValues: bees.map((_, i) => i), formatter: (v: number) => featureName(bees[v]?.feature ?? '') },
                },
                series: [
                  {
                    type: 'scatter',
                    symbolSize: t.marks.dotSizeDense,
                    large: true,
                    itemStyle: { opacity: 0.75 },
                    data: bees.flatMap((b, fi) => b.shap.map((s, i) => [s, fi + jitter(fi * 2000 + i) * 0.7, b.value_pct[i]])),
                  },
                ],
              })}
            />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Effect of each category"
            description="Mean SHAP for applicants in each category: the model's learned risk adjustment."
            action={
              <Segmented
                size="sm"
                ariaLabel="Categorical feature"
                value={category}
                onChange={setCategory}
                items={Object.keys(I.per_category).map((k) => ({ value: k, label: featureName(k) }))}
              />
            }
          />
          <CardBody>
            <EChart
              height={300}
              deps={[category]}
              ariaLabel={`Bar chart of mean SHAP by ${featureName(category)}`}
              option={(t) => {
                const entries = Object.entries(I.per_category[category])
                return {
                  grid: { left: 8, right: 16, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => fmt.signed(v, 3) },
                  xAxis: { type: 'value', name: 'mean SHAP', nameLocation: 'middle', nameGap: 24 },
                  yAxis: { type: 'category', inverse: true, data: entries.map(([k]) => titleCase(k)) },
                  series: [
                    {
                      type: 'bar',
                      barMaxWidth: t.marks.bar.lg,
                      data: entries.map(([, v]) => ({
                        value: v,
                        itemStyle: { color: signColor(t, v), borderRadius: v >= 0 ? t.marks.barRadiusH : t.marks.barRadiusHNeg },
                      })),
                    },
                  ],
                }
              }}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Loan-to-income depends on home ownership"
            description="The strongest interaction the model learned (y: SHAP in log-odds). Owners stay safe at almost any ratio; renters' risk jumps past ~30%."
            action={
              <Segmented
                size="sm"
                ariaLabel="Dependence view"
                value={depMode}
                onChange={setDepMode}
                items={[
                  { value: 'combined', label: 'LTI + home' },
                  { value: 'lti_shap', label: 'LTI only' },
                ]}
              />
            }
          />
          <CardBody>
            <EChart
              height={300}
              deps={[depMode]}
              ariaLabel="Scatter of loan-to-income against its SHAP value by home ownership"
              option={(t) => ({
                legend: { data: HOME_ORDER.map(titleCase) },
                grid: { left: 8, right: 16, top: 36, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: {
                  trigger: 'item',
                  formatter: (p: { seriesName: string; color: string; value: [number, number] }) =>
                    tooltipTitle(p.seriesName) +
                    tooltipRow(p.color, 'Loan-to-income', fmt.pct(p.value[0], 0)) +
                    tooltipRow(p.color, 'SHAP', fmt.signed(p.value[1], 2)),
                },
                xAxis: { type: 'value', name: 'Loan-to-income', nameLocation: 'middle', nameGap: 24, max: 0.8, axisLabel: { formatter: (v: number) => fmt.pct(v, 0) } },
                yAxis: { type: 'value' },
                series: HOME_ORDER.map((h, i) => ({
                  name: titleCase(h),
                  type: 'scatter',
                  symbolSize: t.marks.dotSize,
                  itemStyle: { color: t.series[i], opacity: 0.7 },
                  data: I.dependence[h].lti.map((x, j) => [x, I.dependence[h][depMode][j]]),
                })),
              })}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Explaining single decisions"
          description={`Three training applicants. Their pushes add up from the base value (${fmt.pct(1 / (1 + Math.exp(-I.shap_base_value)), 0)}) to the model's score.`}
          action={
            <Segmented
              size="sm"
              ariaLabel="Example applicant"
              value={exampleIdx}
              onChange={setExampleIdx}
              items={I.examples.map((e, i) => ({ value: String(i), label: titleCase(e.label) }))}
            />
          }
        />
        <CardBody className="grid gap-6 lg:grid-major-minor">
          <ShapWaterfall
            baseValue={example.base_value}
            items={example.contributions.map((c) => ({ label: featureName(c.feature), value: c.value, shap: c.shap }))}
          />
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={example.probability >= I.threshold ? 'bad' : 'good'}>
                {example.probability >= I.threshold ? 'Declined' : 'Approved'} at {I.threshold}
              </Badge>
              <Badge tone={example.actual ? 'bad' : 'neutral'}>Actually {example.actual ? 'defaulted' : 'repaid'}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {Object.entries(example.inputs).map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="truncate text-caption text-muted">{featureName(k)}</dt>
                  <dd className="font-medium text-text tabular">
                    {v == null ? 'unknown' : typeof v === 'number' ? (k === 'person_income' || k === 'loan_amnt' ? fmt.money(v) : k === 'loan_percent_income' ? fmt.pct(v, 0) : v) : titleCase(v)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted">
              Model score {fmt.pct(example.probability, 1)} (out-of-fold estimate {fmt.pct(example.oof_probability, 1)}).
            </p>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="What-if: the borderline applicant's loan amount"
            description="Same applicant, only the amount changes. Risk falls, then jumps when loan-to-income crosses 30%: a step the model learned from the data."
          />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Line chart of predicted default probability by loan amount"
              option={(t) => ({
                grid: { left: 8, right: 24, top: 24, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: {
                  trigger: 'axis',
                  formatter: (ps: { dataIndex: number }[]) => {
                    const r = I.what_if[ps[0].dataIndex]
                    return (
                      tooltipTitle(fmt.money(r.loan_amnt)) +
                      tooltipRow(t.series[0], 'P(default)', fmt.pct(r.probability, 1)) +
                      tooltipRow(t.neutral, 'Loan-to-income', fmt.pct(r.loan_to_income, 1))
                    )
                  },
                },
                xAxis: { type: 'category', data: I.what_if.map((r) => fmt.money(r.loan_amnt)) },
                yAxis: { type: 'value', min: 0, max: 0.3, axisLabel: { formatter: (v: number) => fmt.pct(v, 0) } },
                series: [
                  {
                    type: 'line',
                    symbolSize: t.marks.symbolSize,
                    lineStyle: { width: t.marks.lineWidth },
                    itemStyle: { color: t.series[0], borderColor: t.surface, borderWidth: t.marks.ringWidth },
                    data: I.what_if.map((r) => r.probability),
                    markLine: {
                      silent: true,
                      symbol: 'none',
                      lineStyle: { color: t.critical, type: 'dashed', width: t.marks.ruleWidth },
                      label: { formatter: `decline ≥ ${I.threshold}`, color: t.textMuted, fontSize: t.font.xs, position: 'insideStartTop' },
                      data: [{ yAxis: I.threshold }],
                    },
                  },
                ],
              })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Strongest pairwise interactions" description="Mean |SHAP interaction value| between two features." />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Bar chart of the strongest feature interactions"
              option={(t) => ({
                grid: { left: 8, right: 40, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => v.toFixed(3) },
                xAxis: { type: 'value' },
                yAxis: { type: 'category', inverse: true, data: I.interactions.map((r) => `${featureName(r.a)} × ${featureName(r.b)}`) },
                series: [
                  {
                    type: 'bar',
                    barMaxWidth: t.marks.bar.md,
                    itemStyle: { color: t.series[0], borderRadius: t.marks.barRadiusH },
                    label: { show: true, position: 'right', color: t.textMuted, fontSize: t.font.xs, formatter: (p: { value: number }) => p.value.toFixed(2) },
                    data: I.interactions.map((r) => r.strength),
                  },
                ],
              })}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Permutation importance: XGBoost vs the logistic benchmark"
          description="Drop in ROC-AUC when a feature (or group of related features) is shuffled. The affordability group dominates both models."
        />
        <CardBody>
          <EChart
            height={440}
            ariaLabel="Grouped bar chart of permutation importance for both models"
            option={(t) => ({
              legend: { data: [permA, permB] },
              grid: { left: 8, right: 16, top: 36, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
              tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `−${v.toFixed(4)} AUC` },
              xAxis: { type: 'value', name: 'ROC-AUC drop', nameLocation: 'middle', nameGap: 24 },
              yAxis: { type: 'category', inverse: true, data: permRows.map((r) => r.feature.replace('[group] ', 'Group: ').replace(/^(?!Group)(.*)$/, (m) => featureName(m))) },
              series: [permA, permB].map((m) => ({
                name: m,
                type: 'bar',
                barMaxWidth: t.marks.bar.xs,
                barGap: t.marks.barGap,
                itemStyle: { color: modelColor(t, m), borderRadius: t.marks.barRadiusH },
                data: permRows.map((r) => r[`${m}|mean`]),
              })),
            })}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Logistic benchmark: odds relative to a reference category"
          description="How many times higher the odds of default are, holding everything else fixed. Easy to audit, which is why the benchmark is kept."
        />
        <CardBody className="grid gap-6 lg:grid-cols-2">
          {Object.entries(I.relative_odds)
            .filter(([k]) => !k.startsWith('prior'))
            .map(([k, odds]) => (
              <div key={k}>
                <p className="mb-2 text-xs font-semibold text-muted">{titleCase(k)}</p>
                <EChart
                  height={260}
                  ariaLabel={`Bar chart of relative odds for ${k}`}
                  option={(t) => ({
                    grid: { left: 8, right: 48, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${v.toFixed(2)}×` },
                    xAxis: { type: 'log', logBase: 10, min: 0.5 },
                    yAxis: { type: 'category', inverse: true, data: Object.keys(odds).map(titleCase) },
                    series: [
                      {
                        type: 'bar',
                        barMaxWidth: t.marks.bar.md,
                        itemStyle: { color: t.series[1], borderRadius: t.marks.barRadiusH },
                        label: { show: true, position: 'right', color: t.textMuted, fontSize: t.font.xs, formatter: (p: { value: number }) => `${p.value.toFixed(1)}×` },
                        data: Object.values(odds),
                      },
                    ],
                  })}
                />
              </div>
            ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Age: a fairness flag"
          description="Age is a protected characteristic in many lending regimes. The model uses it, so its influence is measured explicitly."
        />
        <CardBody className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <Callout kind="warn" title="Age is in the decline reasons for some applicants">
              Age is among the top 3 reasons for <strong>{fmt.pct(I.age.age_reason_share, 1)}</strong> of declined training applicants (
              {fmt.int(I.age.age_reason_count)} of {fmt.int(I.age.declined)}). Dropping age and credit history costs only{' '}
              <strong>
                {fmt.num(I.age.with_vs_without[0].roc_auc - I.age.with_vs_without[1].roc_auc, 4)} ROC-AUC
              </strong>
              , so a production model should be reviewed for removing it.
            </Callout>
            <DataTable
              rows={I.age.with_vs_without}
              rowKey={(r) => r.model}
              dense
              caption="Model with and without age"
              columns={[
                { key: 'model', header: 'Model', sortable: false },
                { key: 'roc_auc', header: 'ROC-AUC', align: 'right', render: (r) => fmt.num(r.roc_auc, 4) },
                { key: 'pr_auc', header: 'PR-AUC', align: 'right', render: (r) => fmt.num(r.pr_auc, 4) },
                { key: 'brier', header: 'Brier', align: 'right', render: (r) => fmt.num(r.brier, 4) },
              ]}
            />
          </div>
          <DataTable
            rows={I.age.bands}
            rowKey={(r) => r.band}
            caption="Age SHAP by age band"
            columns={[
              { key: 'band', header: 'Age band', sortable: false, render: (r) => r.band.replace('(', '').replace(']', '').replace(', ', '–') },
              { key: 'applicants', header: 'Applicants', align: 'right', render: (r) => fmt.int(r.applicants) },
              { key: 'mean_shap', header: 'Mean push', align: 'right', render: (r) => fmt.signed(r.mean_shap, 3) },
              { key: 'largest_push', header: 'Largest push', align: 'right', render: (r) => fmt.signed(r.largest_push, 2) },
            ]}
          />
        </CardBody>
      </Card>
    </div>
  )
}
