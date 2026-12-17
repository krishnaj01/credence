import { useId } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Tabs'
import { titleCase } from '@/lib/format'
import { DEFAULT_APPLICANT, usePredictionStore } from '@/stores/predictionStore'
import type { ApplicantInput, Schema } from '@/types/results'
import type { FieldErrors } from '../validation'
import { NumberField } from './NumberField'

const INTENT_LABEL: Record<string, string> = {
  DEBTCONSOLIDATION: 'Debt consolidation',
  EDUCATION: 'Education',
  HOMEIMPROVEMENT: 'Home improvement',
  MEDICAL: 'Medical',
  PERSONAL: 'Personal',
  VENTURE: 'Business venture',
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-5">
      <legend className="mb-4 text-[11px] font-semibold tracking-[0.14em] text-accent uppercase">{title}</legend>
      {children}
    </fieldset>
  )
}

export function ApplicantForm({ schema, errors }: { schema: Schema; errors: FieldErrors }) {
  const applicant = usePredictionStore((s) => s.applicant)
  const setField = usePredictionStore((s) => s.setField)
  const setApplicant = usePredictionStore((s) => s.setApplicant)
  const reset = usePredictionStore((s) => s.reset)
  const intentId = useId()
  const n = schema.numeric
  const presets: { label: string; inputs: ApplicantInput }[] = [{ label: 'Notebook example', inputs: DEFAULT_APPLICANT }, ...schema.presets]
  const activePreset = presets.find((p) => JSON.stringify(p.inputs) === JSON.stringify(applicant))?.label

  const num = <K extends keyof ApplicantInput>(key: K) => (v: number | null) => setField(key, v as ApplicantInput[K])

  return (
    <Card>
      <CardHeader
        title="Applicant"
        description="Change any field: the score updates as you type."
        action={
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="size-3.5" /> Reset
          </Button>
        }
      />
      <CardBody className="space-y-7">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted">Start from</p>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setApplicant(p.inputs)}
                aria-pressed={activePreset === p.label}
                className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-border-strong hover:text-text aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <Section title="Borrower">
          <NumberField
            label="Age"
            value={applicant.person_age}
            onChange={num('person_age')}
            min={18}
            max={100}
            sliderMin={18}
            sliderMax={70}
            suffix="years"
            error={errors.person_age}
          />
          <NumberField
            label="Annual income"
            value={applicant.person_income}
            onChange={num('person_income')}
            min={1}
            max={10_000_000}
            sliderMin={Math.round(n.person_income.p01 / 1000) * 1000}
            sliderMax={Math.round(n.person_income.p99 / 1000) * 1000}
            step={500}
            prefix="$"
            error={errors.person_income}
          />
          <NumberField
            label="Employment length"
            value={applicant.person_emp_length}
            onChange={num('person_emp_length')}
            min={0}
            max={60}
            sliderMin={0}
            sliderMax={n.person_emp_length.p99}
            suffix="years"
            allowUnknown
            error={errors.person_emp_length}
          />
          <NumberField
            label="Credit history length"
            value={applicant.cb_person_cred_hist_length}
            onChange={num('cb_person_cred_hist_length')}
            min={0}
            max={80}
            sliderMin={n.cb_person_cred_hist_length.min}
            sliderMax={n.cb_person_cred_hist_length.max}
            suffix="years"
            error={errors.cb_person_cred_hist_length}
          />
          <div className="space-y-2">
            <p className="text-xs font-semibold text-text">Home ownership</p>
            <Segmented
              size="sm"
              ariaLabel="Home ownership"
              className="w-full"
              value={applicant.person_home_ownership}
              onChange={(v) => setField('person_home_ownership', v)}
              items={['RENT', 'MORTGAGE', 'OWN', 'OTHER'].map((v) => ({ value: v, label: titleCase(v) }))}
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-text">Previous default on file</p>
            <Segmented
              size="sm"
              ariaLabel="Previous default on file"
              value={applicant.cb_person_default_on_file}
              onChange={(v) => setField('cb_person_default_on_file', v)}
              items={[
                { value: 'N', label: 'No' },
                { value: 'Y', label: 'Yes' },
              ]}
            />
          </div>
        </Section>

        <Section title="Loan">
          <NumberField
            label="Loan amount"
            value={applicant.loan_amnt}
            onChange={num('loan_amnt')}
            min={1}
            max={1_000_000}
            sliderMin={500}
            sliderMax={n.loan_amnt.max}
            step={100}
            prefix="$"
            hint={`${(applicant.loan_amnt / applicant.person_income * 100).toFixed(0)}% of annual income`}
            error={errors.loan_amnt}
          />
          <div className="space-y-2">
            <label htmlFor={intentId} className="text-xs font-semibold text-text">
              Purpose
            </label>
            <select
              id={intentId}
              className="field"
              value={applicant.loan_intent}
              onChange={(e) => setField('loan_intent', e.target.value)}
            >
              {schema.categorical.loan_intent.map((v) => (
                <option key={v} value={v}>
                  {INTENT_LABEL[v] ?? titleCase(v)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-text">Lender grade</p>
            <Segmented
              size="sm"
              ariaLabel="Loan grade"
              className="w-full"
              value={applicant.loan_grade}
              onChange={(v) => setField('loan_grade', v)}
              items={schema.grade_order.map((g) => ({ value: g, label: g }))}
            />
          </div>
          <NumberField
            label="Interest rate"
            value={applicant.loan_int_rate}
            onChange={num('loan_int_rate')}
            min={0}
            max={40}
            sliderMin={n.loan_int_rate.min}
            sliderMax={n.loan_int_rate.max}
            step={0.01}
            suffix="%"
            allowUnknown
            hint="Set by the lender, closely tied to the grade."
          />
        </Section>
      </CardBody>
    </Card>
  )
}
