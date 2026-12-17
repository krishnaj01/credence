import { EChart } from '@/components/charts/EChart'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import type { Analysis } from '@/types/results'
import { heatmapOption } from '../charts'

const prettyBand = (b: string) => b.replace(/[(\]]/g, '').replace(', ', '–')

export function AffordabilityTab({ analysis }: { analysis: Analysis }) {
  const { rows, cols, rate, count } = analysis.home_lti
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Default rate: home ownership × loan-to-income"
          description="The discovery of phase 6. Hover a cell for the number of applicants behind it."
        />
        <CardBody>
          <EChart
            height={320}
            ariaLabel="Heatmap of default rate by home ownership and loan-to-income band"
            option={(t) => heatmapOption(t, rows, cols.map(prettyBand), rate, { counts: count, xName: 'loan amount ÷ income' })}
          />
        </CardBody>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Callout kind="tip" title="The renter cliff">
          Renters who borrow more than <strong>30% of their income</strong> default almost every time (96–100%), against 27% in the 20–30% band just below
          that line. Owners and mortgage holders barely react to the same threshold.
        </Callout>
        <Callout kind="why">
          A linear model can't draw a cliff like this on its own, so phase 6 adds explicit <code>lti × home</code> slopes and a
          <code> high_lti_renter</code> flag, lifting the benchmark to 0.900 ROC-AUC. XGBoost learns the cliff by itself (see the SHAP
          dependence plot on the models page).
        </Callout>
      </div>
    </div>
  )
}
