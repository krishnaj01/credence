import { useState } from 'react'
import { EChart } from '@/components/charts/EChart'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Tabs'
import { featureName, fmt } from '@/lib/format'
import type { Analysis } from '@/types/results'
import { distributionOption } from '../charts'

const NOTES: Record<string, string> = {
  person_income: 'Shown on a log scale: raw income is extremely right-skewed (up to 6M). Defaulters sit clearly lower.',
  loan_percent_income: 'The clearest separation among numeric features (single-feature ROC-AUC 0.72): defaulters borrow a much larger share of their income.',
  loan_int_rate: 'Defaulters pay higher rates, but rate is set by the lender from the grade, so it partly mirrors the lender’s own risk view.',
  loan_amnt: 'Loan size alone separates the classes only weakly; relative to income it matters far more.',
  person_age: 'Age distributions almost overlap: age carries little signal.',
  person_emp_length: 'Employment length separates the classes only weakly (single-feature ROC-AUC 0.57); its missingness is the stronger signal.',
  cb_person_cred_hist_length: 'Credit history length barely differs between the two groups.',
}

export function DistributionsTab({ analysis }: { analysis: Analysis }) {
  const features = Object.keys(analysis.distributions)
  const [feature, setFeature] = useState(features.includes('loan_percent_income') ? 'loan_percent_income' : features[0])
  const stats = analysis.distributions[feature].stats

  return (
    <Card>
      <CardHeader
        title="Distribution by outcome"
        description="Density of each numeric feature for repaid and defaulted loans (training data, 0.5–99.5% range)."
        action={
          <Segmented
            ariaLabel="Feature"
            size="sm"
            items={features.map((f) => ({ value: f, label: featureName(f) }))}
            value={feature}
            onChange={setFeature}
          />
        }
      />
      <CardBody className="grid gap-6 lg:grid-cols-[1fr_240px]">
        <EChart height={340} ariaLabel={`Density of ${featureName(feature)} for repaid and defaulted loans`} deps={[feature]} option={(t) => distributionOption(t, analysis, feature)} />
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['Median', stats['50%']],
              ['Mean', stats.mean],
              ['1st pct', stats['1%']],
              ['99th pct', stats['99%']],
              ['Min', stats.min],
              ['Max', stats.max],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-sm border border-border bg-surface-2/50 p-2.5">
                <dt className="text-[11px] text-muted">{k}</dt>
                <dd className="font-semibold text-text tabular">{fmt.compact(v as number)}</dd>
              </div>
            ))}
          </dl>
          <Callout kind="tip">{NOTES[feature] ?? 'Compare where the two curves separate.'}</Callout>
        </div>
      </CardBody>
    </Card>
  )
}
