import { useTabParam } from '@/hooks/useTabParam'
import { ResultsGate } from '@/components/ResultsGate'
import { PageHeader } from '@/components/ui/PageHeader'
import { Segmented } from '@/components/ui/Tabs'
import { CurvesTab } from './tabs/CurvesTab'
import { ExperimentsTab } from './tabs/ExperimentsTab'
import { InterpretationTab } from './tabs/InterpretationTab'
import { LeaderboardTab } from './tabs/LeaderboardTab'
import { SignificanceTab } from './tabs/SignificanceTab'
import { TestSetTab } from './tabs/TestSetTab'
import { ThresholdTab } from './tabs/ThresholdTab'
import { TuningTab } from './tabs/TuningTab'

const TABS = [
  { value: 'leaderboard', label: 'Leaderboard' },
  { value: 'curves', label: 'Curves' },
  { value: 'experiments', label: 'Experiments' },
  { value: 'significance', label: 'Significance' },
  { value: 'tuning', label: 'Tuning' },
  { value: 'threshold', label: 'Threshold' },
  { value: 'interpretation', label: 'Interpretation' },
  { value: 'test', label: 'Test set' },
] as const
type Tab = (typeof TABS)[number]['value']

export default function ModelsPage() {
  const [tab, setTab] = useTabParam<Tab>(TABS.map((t) => t.value), 'leaderboard')
  return (
    <>
      <PageHeader
        eyebrow="Phases 3–9"
        title="Model comparison"
        description="Fifteen models, one harness: identical folds, identical metrics. Then tuning, a cost-based threshold, three interpretation methods and a single look at the untouched test set."
      />
      <Segmented ariaLabel="Model comparison sections" items={[...TABS]} value={tab} onChange={setTab} className="mb-6" />
      <ResultsGate names={['models', 'interpretation', 'evaluation', 'overview']}>
        {({ models, interpretation, evaluation, overview }) => (
          <div key={tab} className="animate-fade-up">
            {tab === 'leaderboard' && <LeaderboardTab models={models} final={overview.final_model} />}
            {tab === 'curves' && <CurvesTab models={models} baseRate={overview.model_card.training_data.train_default_rate} />}
            {tab === 'experiments' && <ExperimentsTab models={models} />}
            {tab === 'significance' && <SignificanceTab models={models} />}
            {tab === 'tuning' && <TuningTab models={models} />}
            {tab === 'threshold' && <ThresholdTab models={models} />}
            {tab === 'interpretation' && <InterpretationTab interpretation={interpretation} />}
            {tab === 'test' && <TestSetTab evaluation={evaluation} overview={overview} />}
          </div>
        )}
      </ResultsGate>
    </>
  )
}
