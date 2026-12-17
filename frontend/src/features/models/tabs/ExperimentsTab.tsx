import { EChart } from '@/components/charts/EChart'
import { marks } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { fmt, titleCase } from '@/lib/format'
import type { Models, StoreRow } from '@/types/results'

const stripPrefix = (s: string) => s.replace(/^[A-Z]\d?\. /, '')

export function ExperimentsTab({ models }: { models: Models }) {
  const ablationFull = models.ablation.filter((r) => r.feature_set === 'full')
  const ablationApplicant = models.ablation.filter((r) => r.feature_set === 'applicant_only')
  const depth = models.depth_sweep
  const cs = models.c_sweep

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          eyebrow="Phase 4"
          title="Feature engineering ablation (logistic regression)"
          description="Each variant adds or changes one thing, all scored on the same folds. The engineered one-hot version became the default linear preprocessor."
        />
        <CardBody className="grid gap-6 xl:grid-cols-2">
          {[
            { label: 'Full feature set', rows: ablationFull },
            { label: 'Applicant-only', rows: ablationApplicant },
          ].map(({ label, rows }) => (
            <div key={label}>
              <p className="mb-2 text-xs font-semibold text-muted">{label}</p>
              <DataTable<StoreRow>
                rows={rows}
                rowKey={(r) => r.name}
                dense
                caption={`Ablation, ${label}`}
                columns={[
                  { key: 'name', header: 'Variant', render: (r) => stripPrefix(r.name) },
                  { key: 'roc_auc', header: 'ROC-AUC', align: 'right', render: (r) => fmt.num(r.roc_auc, 4) },
                  { key: 'pr_auc', header: 'PR-AUC', align: 'right', render: (r) => fmt.num(r.pr_auc, 4) },
                  { key: 'brier', header: 'Brier', align: 'right', render: (r) => fmt.num(r.brier, 4) },
                ]}
              />
            </div>
          ))}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Phase 5" title="Decision tree: bias–variance" description="Training-fold vs validation ROC-AUC as the tree grows. Validation peaks at depth 8; deeper trees only memorise (a fully grown tree scores 1.0 on training folds)." />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Line chart of train and validation ROC-AUC by tree depth"
              option={(t) => ({
                legend: { data: ['Train folds', 'Validation fold'] },
                grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: { trigger: 'axis', valueFormatter: (v: number) => v.toFixed(4) },
                xAxis: { type: 'category', name: 'max_depth', nameLocation: 'middle', nameGap: 26, data: depth.map((d) => d.name.replace('depth=', '').replace('None', 'full')) },
                yAxis: { type: 'value', min: 0.8, max: 1 },
                series: [
                  { name: 'Train folds', type: 'line', symbolSize: marks.symbolSize, lineStyle: { width: marks.lineWidth }, itemStyle: { color: t.series[1] }, data: depth.map((d) => d.train_roc_auc) },
                  { name: 'Validation fold', type: 'line', symbolSize: marks.symbolSize, lineStyle: { width: marks.lineWidth }, itemStyle: { color: t.series[0] }, data: depth.map((d) => d.roc_auc) },
                ],
              })}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader eyebrow="Phase 5" title="Regularization strength (C)" description="Logistic regression ROC-AUC for C from 0.001 to 10. Anything from 0.1 up is on a plateau." />
          <CardBody>
            <EChart
              height={300}
              ariaLabel="Line chart of ROC-AUC by regularization strength"
              option={(t) => ({
                grid: { left: 8, right: 16, top: 24, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
                tooltip: { trigger: 'axis', valueFormatter: (v: number) => v.toFixed(4) },
                xAxis: { type: 'category', name: 'C', nameLocation: 'middle', nameGap: 26, data: cs.map((c) => c.name.replace('C=', '')) },
                yAxis: { type: 'value', min: 0.85, max: 0.885, axisLabel: { formatter: (v: number) => v.toFixed(3) } },
                series: [{ type: 'line', symbolSize: marks.symbolSize, lineStyle: { width: marks.lineWidth }, itemStyle: { color: t.series[0] }, data: cs.map((c) => c.roc_auc) }],
              })}
            />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Phase 5" title="Class weights" description="Re-weighting the minority class shifts probabilities upwards: ranking barely moves, probability quality drops." />
          <CardBody>
            <DataTable<StoreRow>
              rows={models.class_weight}
              rowKey={(r) => r.name}
              dense
              caption="Class weight comparison"
              columns={[
                { key: 'name', header: 'Setting', render: (r) => r.name.replace('LogReg, ', '') },
                { key: 'roc_auc', header: 'ROC-AUC', align: 'right', render: (r) => fmt.num(r.roc_auc, 4) },
                { key: 'log_loss', header: 'Log loss', align: 'right', render: (r) => fmt.num(r.log_loss, 4) },
                { key: 'brier', header: 'Brier', align: 'right', render: (r) => fmt.num(r.brier, 4) },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader eyebrow="Phase 7" title="Calibration methods" description="Platt (sigmoid) and isotonic calibration against the raw models." />
          <CardBody>
            <DataTable<StoreRow>
              rows={models.calibration_methods}
              rowKey={(r) => r.name}
              dense
              caption="Calibration method comparison"
              columns={[
                { key: 'model', header: 'Model', sortValue: (r) => r.name, render: (r) => (r.name.startsWith('LogReg') ? 'LogReg benchmark' : r.name.split(' | ')[0]) },
                { key: 'method', header: 'Method', sortValue: (r) => r.name.split(' | ')[1], render: (r) => titleCase(r.name.split(' | ')[1]) },
                { key: 'roc_auc', header: 'ROC-AUC', align: 'right', render: (r) => fmt.num(r.roc_auc, 4) },
                { key: 'log_loss', header: 'Log loss', align: 'right', render: (r) => fmt.num(r.log_loss, 4) },
                { key: 'brier', header: 'Brier', align: 'right', render: (r) => fmt.num(r.brier, 4) },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <Callout kind="tip">
        No calibration step is used: for both models, Platt and isotonic move log loss and Brier by less than 0.001 and cost extra
        fitting time. Gradient boosting with log loss is already well calibrated here.
      </Callout>
    </div>
  )
}
