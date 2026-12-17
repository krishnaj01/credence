import { useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import { signColor } from '@/components/charts/helpers'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Tabs'
import { featureName } from '@/lib/format'
import type { Analysis } from '@/types/results'
import { hBarsOption } from '../charts'

const STRENGTH_ORDER = ['useless', 'weak', 'medium', 'strong', 'suspicious (> 0.5)']

export function InformationTab({ analysis }: { analysis: Analysis }) {
  const [woe, setWoe] = useState<'woe_grade' | 'woe_income'>('woe_grade')
  const iv = [...analysis.iv].reverse()
  const auc = Object.entries(analysis.single_feature_auc).reverse()
  const bins = analysis[woe]

  return (
    <div className="space-y-6">
      <Callout kind="why" title="WoE and IV in plain words">
        <strong>Weight of Evidence</strong> asks, for each bin of a feature: are good borrowers or defaulters over-represented here?
        Positive WoE means mostly good borrowers, negative means mostly defaulters. <strong>Information Value</strong> adds those gaps up
        into one score per feature: below 0.02 useless, 0.1–0.3 medium, above 0.5 suspiciously strong (worth checking for leakage).
      </Callout>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Information Value per feature" description="Colour steps with the IV band, from useless to suspicious." />
          <CardBody>
            <EChart
              height={360}
              ariaLabel="Bar chart of Information Value per feature"
              option={(t) => {
                const ramp = t.sequential.slice(2)
                return hBarsOption(
                  t,
                  iv.map((r) => featureName(r.feature)),
                  iv.map((r) => r.IV),
                  (v) => v.toFixed(3),
                  iv.map((r) => ramp[Math.round((STRENGTH_ORDER.indexOf(r.strength) / (STRENGTH_ORDER.length - 1)) * (ramp.length - 1))]),
                )
              }}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="ROC-AUC of each feature alone" description="How well a single feature ranks defaulters above good borrowers (0.5 = random)." />
          <CardBody>
            <EChart
              height={360}
              ariaLabel="Bar chart of single-feature ROC-AUC"
              option={(t) => ({ ...hBarsOption(t, auc.map(([k]) => featureName(k.replace(' (ordinal)', ''))), auc.map(([, v]) => v), (v) => v.toFixed(3)), xAxis: { type: 'value', min: 0.5, max: 0.8 } })}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Weight of Evidence by bin"
          description="Red bins hold more defaulters than average, teal bins more good borrowers."
          action={
            <Segmented
              ariaLabel="WoE feature"
              size="sm"
              items={[
                { value: 'woe_grade', label: 'Loan grade' },
                { value: 'woe_income', label: 'Income' },
              ]}
              value={woe}
              onChange={setWoe}
            />
          }
        />
        <CardBody>
          <EChart
            height={300}
            ariaLabel="Bar chart of Weight of Evidence per bin"
            deps={[woe]}
            option={(t) => ({
              grid: { left: 8, right: 16, top: 16, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
              tooltip: {
                trigger: 'item',
                formatter: (p: { dataIndex: number }) => {
                  const b = bins[p.dataIndex]
                  return `<b>${b.bin}</b><br/>WoE ${b.woe.toFixed(3)} · ${b.good.toLocaleString()} good / ${b.bad.toLocaleString()} bad`
                },
              },
              xAxis: { type: 'category', data: bins.map((b) => b.bin), axisLabel: { interval: 0, rotate: woe === 'woe_income' ? 30 : 0, fontSize: t.font.xs } },
              yAxis: { type: 'value', name: 'WoE', nameLocation: 'middle', nameGap: 36 },
              series: [
                {
                  type: 'bar',
                  barMaxWidth: t.marks.bar.max,
                  data: bins.map((b) => ({
                    value: b.woe,
                    itemStyle: { color: signColor(t, -b.woe), borderRadius: b.woe >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] },
                  })),
                },
              ],
            })}
          />
        </CardBody>
      </Card>
    </div>
  )
}
