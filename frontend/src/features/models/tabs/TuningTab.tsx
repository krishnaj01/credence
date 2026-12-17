import { EChart } from '@/components/charts/EChart'
import { modelColor } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { fmt } from '@/lib/format'
import type { Models } from '@/types/results'

const NAME: Record<string, string> = { XGBoost: 'XGBoost (tuned)', LightGBM: 'LightGBM (tuned)' }

export function TuningTab({ models }: { models: Models }) {
  const entries = Object.entries(models.tuning)
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Every configuration tried, best to worst"
          description="30 random configurations per model, each scored on the same 5 folds. The best barely beats the untuned defaults (see below)."
        />
        <CardBody>
          <EChart
            height={360}
            ariaLabel="Line chart of cross-validated ROC-AUC for every tuning configuration"
            option={(t) => ({
              legend: { data: entries.map(([m]) => m) },
              grid: { left: 8, right: 24, top: 44, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
              tooltip: {
                trigger: 'item',
                formatter: (p: { seriesName: string; dataIndex: number; value: [number, number] }) => {
                  const cfg = models.tuning[p.seriesName].configs[p.dataIndex]
                  const params = Object.entries(cfg)
                    .filter(([k]) => !['roc_auc', 'roc_auc_std', 'train_roc_auc', 'log_loss'].includes(k))
                    .map(([k, v]) => `${k}: ${Number.isInteger(v) ? v : v.toFixed(3)}`)
                    .join('<br/>')
                  return `<b>${p.seriesName} · rank ${p.dataIndex + 1}</b><br/>ROC-AUC ${cfg.roc_auc.toFixed(4)}<br/><span style="opacity:.7">${params}</span>`
                },
              },
              xAxis: { type: 'value', min: 1, max: 30, name: 'Configuration rank', nameLocation: 'middle', nameGap: 26 },
              yAxis: { type: 'value', min: 0.915, max: 0.95, axisLabel: { formatter: (v: number) => v.toFixed(3) } },
              series: entries.map(([m, tune]) => {
                const color = modelColor(t, NAME[m] ?? m)
                return {
                  name: m,
                  type: 'line',
                  symbolSize: t.marks.symbolSize,
                  lineStyle: { width: t.marks.lineWidth, color },
                  itemStyle: { color, borderColor: t.surface, borderWidth: t.marks.ringWidth },
                  data: tune.configs.map((c, i) => [i + 1, c.roc_auc]),
                }
              }),
            })}
          />
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {entries.map(([m, tune]) => (
          <Card key={m}>
            <CardHeader
              title={`${m}: winning configuration`}
              description={`Best CV ROC-AUC ${fmt.num(tune.configs[0].roc_auc, 4)} vs ${fmt.num(tune.default_auc, 4)} with defaults.`}
            />
            <CardBody>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Object.entries(tune.best_params).map(([k, v]) => (
                  <div key={k} className="rounded-sm border border-border bg-surface-2/50 px-3 py-2">
                    <dt className="font-mono text-caption text-muted">{k}</dt>
                    <dd className="font-semibold text-text tabular">{Number.isInteger(v) ? v : v.toFixed(3)}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
        ))}
      </div>

      <Callout kind="tip" title="A plateau, not a breakthrough">
        Bad settings clearly hurt, but the top configurations sit within a hair of the defaults, and the corrected t-test finds no
        significant gain (p = 0.90 vs defaults). The tuned XGBoost is kept because its train–validation gap is a little smaller
        (0.038 vs 0.043), not because it scores higher.
      </Callout>
    </div>
  )
}
