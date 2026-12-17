import { EChart, type OptionBuilder } from '@/components/charts/EChart'
import type { ChartTokens } from '@/components/charts/chartTheme'
import { modelColor, pct, sequentialSteps, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { featureName } from '@/lib/format'
import type { ProjectData } from './phases'

type Builder = (d: ProjectData) => { title: string; aria: string; option: OptionBuilder }

const vBars = (t: ChartTokens, labels: string[], values: number[], fmt: (v: number) => string, colors?: string[], min?: number) => ({
  grid: { left: 8, right: 8, top: 24, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
  tooltip: { trigger: 'item', formatter: (p: { name: string; value: number }) => `<b>${p.name}</b><br/>${fmt(p.value)}` },
  xAxis: { type: 'category', data: labels, axisLabel: { interval: 0, color: t.textMuted, fontSize: t.font.xs, rotate: labels.some((l) => l.length > 10) ? 30 : 0 } },
  yAxis: { type: 'value', min, axisLabel: { formatter: fmt } },
  series: [
    {
      type: 'bar',
      barMaxWidth: t.marks.barMaxWidth,
      data: values.map((v, i) => ({ value: v, itemStyle: { color: colors?.[i] ?? t.series[0], borderRadius: t.marks.barRadiusV } })),
      label: { show: true, position: 'top', color: t.textMuted, fontSize: t.font.xs, formatter: (p: { value: number }) => fmt(p.value) },
    },
  ],
})

const BUILDERS: Record<string, Builder> = {
  audit: (d) => ({
    title: 'Rows remaining after each cleaning step',
    aria: 'Bar chart of rows remaining after each cleaning step',
    option: (t) => vBars(t, d.overview.cleaning.map((c) => c.step.replace('drop ', '− ')), d.overview.cleaning.map((c) => c.rows_after), (v) => v.toLocaleString(), undefined, 32300),
  }),
  eda: (d) => {
    const rows = [...d.analysis.rate_by_category.loan_grade].sort((a, b) => a.category.localeCompare(b.category))
    return {
      title: 'Default rate by loan grade (train)',
      aria: 'Bar chart of default rate per loan grade',
      option: (t) => vBars(t, rows.map((r) => r.category), rows.map((r) => r.default_rate), (v) => pct(v), sequentialSteps(t, rows.length)),
    }
  },
  cv: (d) => {
    const models = ['XGBoost (tuned)', 'Random forest', 'LogReg (L2) + affordability'].filter((m) => d.models.fold_auc[m])
    return {
      title: 'ROC-AUC on each of the 5 shared folds',
      aria: 'Line chart of per-fold ROC-AUC for three models',
      option: (t) => ({
        legend: { data: models },
        grid: { left: 8, right: 16, top: 64, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: ['Fold 1', 'Fold 2', 'Fold 3', 'Fold 4', 'Fold 5'] },
        yAxis: { type: 'value', min: 0.88, max: 0.96, axisLabel: { formatter: (v: number) => v.toFixed(2) } },
        series: models.map((m) => ({
          name: m,
          type: 'line',
          symbolSize: t.marks.symbolSize,
          lineStyle: { width: t.marks.lineWidth },
          itemStyle: { color: modelColor(t, m) },
          data: d.models.fold_auc[m],
        })),
      }),
    }
  },
  features: (d) => {
    const rows = d.models.ablation.filter((r) => r.feature_set === 'full' && r.roc_auc != null)
    const sorted = [...rows].sort((a, b) => (a.roc_auc ?? 0) - (b.roc_auc ?? 0))
    return {
      title: 'Feature engineering ablation (logistic regression, full set)',
      aria: 'Bar chart of ROC-AUC per feature engineering variant',
      option: (t) => vBars(t, sorted.map((r) => r.name.replace(/^[A-Z]\d?\. /, '')), sorted.map((r) => r.roc_auc!), (v) => v.toFixed(3), undefined, 0.85),
    }
  },
  models: (d) => {
    const names = ['LogReg (L2)', 'Decision tree (depth 8)', 'Random forest', 'XGBoost', 'LightGBM']
    const get = (m: string, fs: string) => d.models.leaderboard.find((r) => r.model === m && r.feature_set === fs)?.roc_auc ?? null
    return {
      title: 'ROC-AUC with and without the lender’s grade and rate',
      aria: 'Grouped bar chart of ROC-AUC on the full and applicant-only feature sets',
      option: (t) => ({
        legend: { data: ['Full', 'Applicant-only'] },
        grid: { left: 8, right: 8, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        xAxis: { type: 'category', data: names.map((n) => n.replace(' (depth 8)', '')), axisLabel: { interval: 0, fontSize: t.font.xs, color: t.textMuted } },
        yAxis: { type: 'value', min: 0.75, axisLabel: { formatter: (v: number) => v.toFixed(2) } },
        series: [
          { name: 'Full', type: 'bar', barMaxWidth: t.marks.bar.lg, barGap: t.marks.barGapTight, itemStyle: { color: t.series[0], borderRadius: t.marks.barRadiusV }, data: names.map((n) => get(n, 'full')) },
          { name: 'Applicant-only', type: 'bar', barMaxWidth: t.marks.bar.lg, itemStyle: { color: t.series[1], borderRadius: t.marks.barRadiusV }, data: names.map((n) => get(n, 'applicant_only')) },
        ],
      }),
    }
  },
  evaluation: (d) => {
    const entries = Object.entries(d.models.calibration)
      .filter(([m]) => !m.includes('tuned'))
      .sort((a, b) => a[1].ece - b[1].ece)
    return {
      title: 'Expected calibration error, out-of-fold (lower is better)',
      aria: 'Bar chart of expected calibration error per model',
      option: (t) => vBars(t, entries.map(([m]) => m.replace(' (depth 8)', '').replace(' + affordability', ' + aff.')), entries.map(([, c]) => c.ece), (v) => v.toFixed(3)),
    }
  },
  tuning: (d) => {
    const th = d.models.threshold
    const rows = th.table.filter((r) => r.threshold <= 0.9)
    const series = [
      { key: 'precision', label: 'Precision', color: (t: ChartTokens) => t.series[0] },
      { key: 'recall', label: 'Recall', color: (t: ChartTokens) => t.series[1] },
      { key: 'declined_share', label: 'Share declined', color: (t: ChartTokens) => t.series[2] },
    ] as const
    return {
      title: `Precision, recall and declines vs threshold (chosen: ${th.chosen})`,
      aria: 'Line chart of precision, recall and share declined across thresholds',
      option: (t) => ({
        legend: { data: series.map((s) => s.label) },
        grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: {
          trigger: 'axis',
          formatter: (ps: { seriesName: string; value: [number, number]; color: string }[]) =>
            tooltipTitle(`Threshold ${ps[0].value[0].toFixed(2)}`) + ps.map((p) => tooltipRow(p.color, p.seriesName, pct(p.value[1], 1))).join(''),
        },
        xAxis: { type: 'value', min: 0, max: 0.9 },
        yAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: (v: number) => pct(v) } },
        series: series.map((s, i) => ({
          name: s.label,
          type: 'line',
          showSymbol: false,
          lineStyle: { width: t.marks.lineWidth },
          itemStyle: { color: s.color(t) },
          data: rows.map((r) => [r.threshold, r[s.key]]),
          markLine:
            i === 0
              ? { silent: true, symbol: 'none', lineStyle: { color: t.text, type: 'dashed', width: t.marks.ruleWidth }, label: { formatter: `t = ${th.chosen}`, color: t.textMuted }, data: [{ xAxis: th.chosen }] }
              : undefined,
        })),
      }),
    }
  },
  interpretation: (d) => {
    const entries = Object.entries(d.interpretation.shap_mean_abs).slice(0, 8).reverse()
    return {
      title: 'Mean |SHAP value| per input (log-odds)',
      aria: 'Horizontal bar chart of mean absolute SHAP value per model input',
      option: (t) => ({
        grid: { left: 8, right: 40, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: { trigger: 'item', formatter: (p: { name: string; value: number }) => `<b>${p.name}</b><br/>${p.value.toFixed(3)}` },
        xAxis: { type: 'value' },
        yAxis: { type: 'category', data: entries.map(([k]) => featureName(k)), axisLabel: { fontSize: t.font.xs, color: t.textMuted } },
        series: [
          {
            type: 'bar',
            barMaxWidth: t.marks.bar.sm,
            itemStyle: { color: t.series[0], borderRadius: t.marks.barRadiusH },
            data: entries.map(([, v]) => v),
            label: { show: true, position: 'right', color: t.textMuted, fontSize: t.font.xs, formatter: (p: { value: number }) => p.value.toFixed(2) },
          },
        ],
      }),
    }
  },
  test: (d) => {
    const metrics = ['roc_auc', 'pr_auc', 'ks'] as const
    const names = { roc_auc: 'ROC-AUC', pr_auc: 'PR-AUC', ks: 'KS' }
    return {
      title: 'Cross-validation estimate vs one-time test result',
      aria: 'Grouped bar chart comparing CV and test metrics for the final model',
      option: (t) => ({
        legend: { data: ['CV (train)', 'Test'] },
        grid: { left: 8, right: 8, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => v.toFixed(4) },
        xAxis: { type: 'category', data: metrics.map((m) => names[m]) },
        yAxis: { type: 'value', min: 0.6, max: 1 },
        series: [
          { name: 'CV (train)', type: 'bar', barMaxWidth: t.marks.bar.xl, itemStyle: { color: t.series[0], borderRadius: t.marks.barRadiusV }, data: metrics.map((m) => d.overview.test.final_cv[m]) },
          { name: 'Test', type: 'bar', barMaxWidth: t.marks.bar.xl, itemStyle: { color: t.series[2], borderRadius: t.marks.barRadiusV }, data: metrics.map((m) => d.overview.test.final[m]) },
        ],
      }),
    }
  },
}

export function PhaseChart({ phaseId, data }: { phaseId: string; data: ProjectData }) {
  const built = BUILDERS[phaseId]?.(data)
  if (!built) return null
  return (
    <figure className="space-y-2">
      <figcaption className="text-xs font-semibold text-muted">{built.title}</figcaption>
      <EChart height={260} ariaLabel={built.aria} option={built.option} deps={[data]} />
    </figure>
  )
}
