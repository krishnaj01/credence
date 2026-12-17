import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { useMemo } from 'react'
import { ShapWaterfall } from '@/components/charts/ShapWaterfall'
import { ResultsGate } from '@/components/ResultsGate'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { Segmented } from '@/components/ui/Tabs'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePrediction, useSensitivity } from '@/hooks/useApi'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { usePredictionStore } from '@/stores/predictionStore'
import type { Prediction, RangeWarning, Schema, SensitivityFeature } from '@/types/results'
import { ApplicantForm } from './components/ApplicantForm'
import { RiskGauge } from './components/RiskGauge'
import { SensitivityChart } from './components/SensitivityChart'
import { validateApplicant } from './validation'

const SENSITIVITY_FEATURES: { value: SensitivityFeature; label: string }[] = [
  { value: 'loan_amnt', label: 'Loan amount' },
  { value: 'person_income', label: 'Income' },
  { value: 'loan_int_rate', label: 'Interest rate' },
  { value: 'person_emp_length', label: 'Employment' },
  { value: 'cb_person_cred_hist_length', label: 'Credit history' },
  { value: 'person_age', label: 'Age' },
]

const BAND: Record<Prediction['risk_band'], { tone: Tone; label: string }> = {
  low: { tone: 'good', label: 'Low risk' },
  moderate: { tone: 'neutral', label: 'Moderate risk' },
  elevated: { tone: 'warn', label: 'Elevated risk' },
  high: { tone: 'bad', label: 'High risk' },
}

/** Values in a range warning, formatted like the form field they belong to. */
function formatBound(feature: RangeWarning['feature'], v: number) {
  if (feature === 'person_income' || feature === 'loan_amnt') return fmt.money(v)
  if (feature === 'loan_to_income') return fmt.pct(v, 1)
  if (feature.startsWith('loan_int_rate')) return `${v.toFixed(2)}%`
  return `${v} years`
}

export default function PredictPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live model"
        title="Score an applicant"
        description="The tuned XGBoost model from the notebook, served by the FastAPI backend. Every score comes with its SHAP explanation and a what-if curve."
      />
      <ResultsGate names={['schema', 'interpretation']}>
        {({ schema, interpretation }) => {
          const [withAge, withoutAge] = interpretation.age.with_vs_without
          return <Predictor schema={schema} ageAucCost={withAge.roc_auc - withoutAge.roc_auc} />
        }}
      </ResultsGate>
    </>
  )
}

function Predictor({ schema, ageAucCost }: { schema: Schema; ageAucCost: number }) {
  const applicant = usePredictionStore((s) => s.applicant)
  const feature = usePredictionStore((s) => s.sensitivityFeature)
  const setFeature = usePredictionStore((s) => s.setSensitivityFeature)

  const errors = useMemo(() => validateApplicant(applicant), [applicant])
  const debounced = useDebouncedValue(applicant, 250)
  const ready = useMemo(() => Object.keys(validateApplicant(debounced)).length === 0, [debounced])
  const prediction = usePrediction(ready ? debounced : null)
  const sensitivity = useSensitivity(ready ? debounced : null, feature)
  const invalid = Object.keys(errors).length > 0
  const p = prediction.data

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(320px,400px)_1fr]">
      <ApplicantForm schema={schema} errors={errors} />

      <div className="min-w-0 space-y-6">
        <Card className={cn('transition-opacity', (prediction.isFetching || invalid) && 'opacity-70')}>
          <CardHeader
            title="Decision"
            description={p ? `${p.model} · decline if P(default) ≥ ${p.threshold}` : 'Scoring…'}
            action={prediction.isFetching && <Loader2 className="size-4 animate-spin text-muted" aria-label="Updating" />}
          />
          <CardBody>
            {prediction.isError ? (
              <ErrorState error={prediction.error} onRetry={() => prediction.refetch()} />
            ) : !p ? (
              <Skeleton className="h-56" />
            ) : (
              <div className="grid items-center gap-6 md:grid-cols-[minmax(240px,1fr)_1.2fr]">
                <RiskGauge probability={p.probability} threshold={p.threshold} />
                <div className="space-y-4" aria-live="polite">
                  <div
                    className={cn(
                      'flex items-center gap-3 rounded-md border px-4 py-3',
                      p.decision === 'approve' ? 'border-good/30 bg-good-soft' : 'border-bad/30 bg-bad-soft',
                    )}
                  >
                    {p.decision === 'approve' ? (
                      <CheckCircle2 className="size-6 shrink-0 text-good" aria-hidden />
                    ) : (
                      <XCircle className="size-6 shrink-0 text-bad" aria-hidden />
                    )}
                    <div>
                      <p className={cn('text-lg font-bold', p.decision === 'approve' ? 'text-good' : 'text-bad')}>
                        {p.decision === 'approve' ? 'Approve' : 'Decline'}
                      </p>
                      <p className="text-xs text-muted">
                        {fmt.pct(p.probability, 1)} is {p.probability >= p.threshold ? 'at or above' : 'below'} the {fmt.pct(p.threshold, 0)} cut-off
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={BAND[p.risk_band].tone}>{BAND[p.risk_band].label}</Badge>
                    <Badge tone={p.loan_to_income > 0.3 ? 'warn' : 'neutral'}>Loan-to-income {fmt.pct(p.loan_to_income, 0)}</Badge>
                    <Badge>Log-odds {fmt.signed(p.log_odds, 2)}</Badge>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold text-muted">Main reasons pushing towards default</p>
                    {p.reasons.length ? (
                      <ol className="space-y-1.5">
                        {p.reasons.map((r, i) => (
                          <li key={r.feature} className="flex items-center justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate text-text">
                              <span className="mr-2 text-faint tabular">{i + 1}.</span>
                              {r.label} <span className="text-muted">= {r.value}</span>
                            </span>
                            <span className="shrink-0 font-mono text-xs text-bad tabular">{fmt.signed(r.shap, 2)}</span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-muted">Nothing in this application raises the risk above the average applicant.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardBody>
        </Card>

        {p && p.out_of_range.length > 0 && (
          <Callout kind="warn" title="Outside the training data: treat this score as unreliable">
            <ul className="space-y-1">
              {p.out_of_range.map((w) => (
                <li key={w.feature}>
                  <strong>
                    {w.label} {formatBound(w.feature, w.value)}
                  </strong>
                  : training range {formatBound(w.feature, w.min)} – {formatBound(w.feature, w.max)}
                </li>
              ))}
            </ul>
          </Callout>
        )}

        {p?.age_in_reasons && (
          <Callout kind="warn" title="Age is one of the top reasons for this score">
            The model learned an age effect from the data, but age is a protected characteristic in many lending regimes. In the
            notebook, dropping age and credit history cost only {fmt.num(ageAucCost, 4)} ROC-AUC. This is a known limitation of the showcase model, not something a real
            lender should rely on.
          </Callout>
        )}

        {invalid && (
          <Callout kind="warn" title="Fix the highlighted fields">
            The score shown is for the last valid application.
          </Callout>
        )}

        <Card>
          <CardHeader
            title="Why this score"
            description="Every feature's push in log-odds, from the average applicant to this one. Red raises the risk of default, teal lowers it."
          />
          <CardBody>{p ? <ShapWaterfall baseValue={p.base_value} items={p.contributions} /> : <Skeleton className="h-80" />}</CardBody>
        </Card>

        <Card>
          <CardHeader
            title="What if one thing changed?"
            description="P(default) as one input moves across its typical range, everything else as in the form."
          />
          <CardBody className="space-y-4">
            <Segmented size="sm" ariaLabel="Feature to vary" value={feature} onChange={setFeature} items={SENSITIVITY_FEATURES} />
            {sensitivity.isError ? (
              <ErrorState error={sensitivity.error} onRetry={() => sensitivity.refetch()} />
            ) : sensitivity.data ? (
              <div className={cn('transition-opacity', sensitivity.isFetching && 'opacity-60')}>
                <SensitivityChart data={sensitivity.data} />
              </div>
            ) : (
              <Skeleton className="h-72" />
            )}
            <p className="text-xs text-faint">
              Tree models change in steps, so curves can jump at learned cut-offs (for example, loan-to-income near 30%).
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
