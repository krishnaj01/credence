import { useTabParam } from '@/hooks/useTabParam'
import { ResultsGate } from '@/components/ResultsGate'
import { PageHeader } from '@/components/ui/PageHeader'
import { Segmented } from '@/components/ui/Tabs'
import { AffordabilityTab } from './tabs/AffordabilityTab'
import { DistributionsTab } from './tabs/DistributionsTab'
import { InformationTab } from './tabs/InformationTab'
import { QualityTab } from './tabs/QualityTab'
import { RatesTab } from './tabs/RatesTab'
import { RelationshipsTab } from './tabs/RelationshipsTab'

const TABS = [
  { value: 'quality', label: 'Data quality' },
  { value: 'distributions', label: 'Distributions' },
  { value: 'rates', label: 'Default rates' },
  { value: 'relationships', label: 'Relationships' },
  { value: 'information', label: 'WoE & IV' },
  { value: 'affordability', label: 'Affordability' },
] as const
type Tab = (typeof TABS)[number]['value']

export default function AnalysisPage() {
  const [tab, setTab] = useTabParam<Tab>(TABS.map((t) => t.value), 'quality')
  return (
    <>
      <PageHeader
        eyebrow="Phases 1–2"
        title="Data analysis"
        description="What the data looks like, what's wrong with it, and which features separate defaulters from good borrowers. All statistics use the training split only, so nothing leaks from the test set."
      />
      <Segmented ariaLabel="Analysis sections" items={[...TABS]} value={tab} onChange={setTab} className="mb-6" />
      <ResultsGate names={['analysis', 'overview']}>
        {({ analysis, overview }) => (
          <div key={tab} className="animate-fade-up">
            {tab === 'quality' && <QualityTab analysis={analysis} overview={overview} />}
            {tab === 'distributions' && <DistributionsTab analysis={analysis} />}
            {tab === 'rates' && <RatesTab analysis={analysis} />}
            {tab === 'relationships' && <RelationshipsTab analysis={analysis} />}
            {tab === 'information' && <InformationTab analysis={analysis} />}
            {tab === 'affordability' && <AffordabilityTab analysis={analysis} />}
          </div>
        )}
      </ResultsGate>
    </>
  )
}
