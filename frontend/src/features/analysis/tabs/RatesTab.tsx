import { useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Tabs'
import { featureName } from '@/lib/format'
import type { Analysis } from '@/types/results'
import { rateBarsOption } from '../charts'

/** Quantile-bin labels like "(4079.999, 28800.0]" → "4.1k–28.8k". */
function shortBin(label: string) {
  const m = label.match(/^[([]\s*(-?[\d.e+]+),\s*(-?[\d.e+]+)\]$/)
  if (!m) return label
  const f = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(v >= 100000 ? 0 : 1)}k` : `${+v.toFixed(2)}`)
  return `${f(+m[1])}–${f(+m[2])}`
}

export function RatesTab({ analysis }: { analysis: Analysis }) {
  const numeric = Object.keys(analysis.rate_by_bin)
  const categorical = Object.keys(analysis.rate_by_category)
  const [num, setNum] = useState('loan_percent_income')
  const [cat, setCat] = useState('loan_grade')

  const bins = analysis.rate_by_bin[num]
  const cats = [...analysis.rate_by_category[cat]].sort((a, b) =>
    cat === 'loan_grade' ? a.category.localeCompare(b.category) : a.default_rate - b.default_rate,
  )

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Default rate by decile"
          description="Training rows split into 10 equal-sized bins per feature. A grey MISSING bar keeps missing values visible instead of hiding them."
          action={<Segmented ariaLabel="Numeric feature" size="sm" items={numeric.map((f) => ({ value: f, label: featureName(f) }))} value={num} onChange={setNum} />}
        />
        <CardBody>
          <EChart
            height={320}
            ariaLabel={`Default rate per decile of ${featureName(num)}`}
            deps={[num]}
            option={(t) =>
              rateBarsOption(
                t,
                bins.map((b) => shortBin(b.label)),
                bins.map((b) => b.default_rate),
                bins.map((b) => b.n),
                analysis.overall_default_rate,
                (l) => l === 'MISSING',
              )
            }
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Default rate by category"
          description="Grade is the strongest categorical signal, with a cliff between C and D. Renters and debt-consolidation loans also default more."
          action={<Segmented ariaLabel="Categorical feature" size="sm" items={categorical.map((f) => ({ value: f, label: featureName(f) }))} value={cat} onChange={setCat} />}
        />
        <CardBody>
          <EChart
            height={300}
            ariaLabel={`Default rate per category of ${featureName(cat)}`}
            deps={[cat]}
            option={(t) => rateBarsOption(t, cats.map((c) => c.category), cats.map((c) => c.default_rate), cats.map((c) => c.n), analysis.overall_default_rate)}
          />
        </CardBody>
      </Card>
    </div>
  )
}
