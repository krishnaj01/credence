import { CheckCircle2, MinusCircle } from 'lucide-react'
import { EChart } from '@/components/charts/EChart'
import { MODEL_ORDER, modelColor } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { fmt } from '@/lib/format'
import type { Models } from '@/types/results'

export function SignificanceTab({ models }: { models: Models }) {
  const foldModels = MODEL_ORDER.filter((m) => models.fold_auc[m])
  return (
    <div className="space-y-6">
      <Callout kind="why" title="Why a corrected t-test?">
        The five folds share most of their training rows, so their scores are correlated and a plain paired t-test is far too
        confident. The <strong>Nadeau–Bengio correction</strong> inflates the variance to account for that overlap. A difference only
        counts if p &lt; 0.05.
      </Callout>

      <Card>
        <CardHeader title="Pairwise comparisons" description="Mean ROC-AUC difference (A − B) over the 5 shared folds and how many folds A won." />
        <CardBody>
          <DataTable
            rows={models.significance}
            rowKey={(r) => `${r.a}-${r.b}`}
            caption="Corrected paired t-tests"
            columns={[
              { key: 'a', header: 'Model A' },
              { key: 'b', header: 'Model B' },
              { key: 'mean_auc_diff', header: 'AUC diff', align: 'right', render: (r) => fmt.signed(r.mean_auc_diff, 4) },
              { key: 'folds_won', header: 'Folds won', align: 'right', render: (r) => `${r.folds_won} / 5` },
              { key: 'p_value', header: 'p-value', align: 'right', render: (r) => fmt.pValue(r.p_value) },
              {
                key: 'significant',
                header: 'Verdict',
                sortValue: (r) => (r.significant ? 1 : 0),
                render: (r) =>
                  r.significant ? (
                    <span className="inline-flex items-center gap-1.5 text-good">
                      <CheckCircle2 className="size-3.5" /> significant
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-muted">
                      <MinusCircle className="size-3.5" /> tie
                    </span>
                  ),
              },
            ]}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="ROC-AUC on each fold" description="The fold-to-fold pattern is shared by all models: some folds are simply harder. That shared pattern is what makes paired tests powerful." />
        <CardBody>
          <EChart
            height={340}
            ariaLabel="Line chart of ROC-AUC per fold for each model"
            option={(t) => ({
              legend: { data: foldModels, type: 'scroll' },
              grid: { left: 8, right: 16, top: 44, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
              tooltip: { trigger: 'axis', valueFormatter: (v: number) => v.toFixed(4) },
              xAxis: { type: 'category', data: ['Fold 1', 'Fold 2', 'Fold 3', 'Fold 4', 'Fold 5'] },
              yAxis: { type: 'value', min: 0.86, max: 0.96, axisLabel: { formatter: (v: number) => v.toFixed(2) } },
              series: foldModels.map((m) => ({
                name: m,
                type: 'line',
                symbolSize: t.marks.symbolSize,
                lineStyle: { width: t.marks.lineWidth },
                itemStyle: { color: modelColor(t, m), borderColor: t.surface, borderWidth: t.marks.ringWidth },
                data: models.fold_auc[m],
              })),
            })}
          />
        </CardBody>
      </Card>
    </div>
  )
}
