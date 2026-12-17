import { CheckCircle2, Lightbulb } from 'lucide-react'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { ResultsGate } from '@/components/ResultsGate'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/lib/cn'
import { PhaseChart } from './PhaseChart'
import { PHASES } from './phases'

export default function ProjectPage() {
  const { hash } = useLocation()

  return (
    <>
      <PageHeader
        eyebrow="Project journey"
        title="From raw CSV to an explained decision"
        description="The notebook in nine phases. Each one states why it exists, what was done, and what the data said, with every figure taken from the notebook's own outputs."
      />
      <ResultsGate names={['overview', 'analysis', 'models', 'interpretation', 'evaluation']}>
        {(data) => <Timeline data={data} hash={hash} />}
      </ResultsGate>
    </>
  )
}

function Timeline({ data, hash }: { data: Parameters<typeof PhaseChart>[0]['data']; hash: string }) {
  // Scroll to the phase linked from the overview page once the content exists
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])

  return (
    <div className="grid gap-10 xl:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Phases" className="hidden xl:block">
        <ol className="sticky top-24 space-y-1 border-l border-border">
          {PHASES.map((p) => (
            <li key={p.id}>
              <a
                href={`#${p.id}`}
                className={cn(
                  '-ml-px block border-l-2 py-1.5 pl-4 text-[13px] transition-colors',
                  hash === `#${p.id}` ? 'border-accent font-semibold text-text' : 'border-transparent text-muted hover:text-text',
                )}
              >
                <span className="mr-2 font-mono text-[11px] text-faint">{p.number}</span>
                {p.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <ol className="relative space-y-8">
        {PHASES.map((phase) => (
          <li key={phase.id} id={phase.id} className="scroll-mt-24">
            <Card className="overflow-hidden">
              <div className="grid lg:grid-cols-2">
                <div className="space-y-5 p-6 sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-sm gradient-accent font-mono text-sm font-bold text-on-accent shadow-md">
                      {phase.number}
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">Phase {phase.number}</p>
                      <h2 className="text-lg font-bold tracking-tight text-text">{phase.title}</h2>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-muted">{phase.why}</p>
                  <ul className="space-y-2">
                    {phase.steps.map((s) => (
                      <li key={s} className="flex gap-2.5 text-[13px] leading-relaxed text-text">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-5 border-t border-border bg-surface-2/40 p-6 sm:p-7 lg:border-t-0 lg:border-l">
                  <PhaseChart phaseId={phase.id} data={data} />
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-good uppercase">
                      <Lightbulb className="size-3.5" aria-hidden /> What we found
                    </p>
                    <ul className="space-y-1.5">
                      {phase.findings(data).map((f) => (
                        <li key={f} className="text-[13px] leading-relaxed text-muted before:mr-2 before:text-faint before:content-['—']">
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  )
}
