import { ArrowRight, BadgeCheck, Database, Layers, ShieldAlert, Sparkles, Target, TrendingDown } from 'lucide-react'
import { Link } from 'react-router'
import { ResultsGate } from '@/components/ResultsGate'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { PHASES } from '@/features/project/phases'
import { fmt } from '@/lib/format'
import { GainsChart } from './components/GainsChart'
import { LeaderboardMiniChart } from './components/LeaderboardMiniChart'

export default function HomePage() {
  return (
    <ResultsGate names={['overview', 'models', 'evaluation']}>
      {({ overview, models, evaluation }) => {
        const { test, dataset } = overview
        const costCut = 1 - test.decisions.cost / test.benchmark_decisions.cost
        return (
          <div className="space-y-14">
            {/* Hero */}
            <section className="relative animate-fade-up pt-4">
              <div className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-72 w-hero-glow -translate-x-1/2 glow-bg blur-2xl" aria-hidden />
              <Badge tone="accent" className="mb-5">
                <Sparkles className="size-3" /> Classical ML · 9-phase notebook · live API
              </Badge>
              <h1 className="max-w-4xl text-4xl leading-display font-extrabold tracking-tight text-text sm:text-6xl">
                Predicting loan default, <span className="gradient-text">end to end</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                From a {fmt.int(dataset.rows)}-row credit dataset to a calibrated, explained XGBoost model: audited data, leak-proof
                pipelines, {overview.models_compared} models compared on the same folds, a cost-based decision threshold and SHAP
                reasons for every applicant.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink to="/predict" size="lg">
                  Score an applicant <ArrowRight className="size-4" />
                </ButtonLink>
                <ButtonLink to="/project" variant="secondary" size="lg">
                  Walk through the project
                </ButtonLink>
              </div>
            </section>

            {/* Headline numbers */}
            <section aria-label="Headline results" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Test ROC-AUC"
                icon={Target}
                value={fmt.num(test.final.roc_auc, 3)}
                sub={`95% CI ${fmt.num(test.roc_auc_ci['2.5%'], 3)}–${fmt.num(test.roc_auc_ci['97.5%'], 3)} · CV ${fmt.num(test.final_cv.roc_auc, 3)}`}
              />
              <StatCard
                label="Defaulters caught"
                icon={BadgeCheck}
                value={fmt.pct(test.decisions.recall, 0)}
                sub={`while declining ${fmt.pct(test.decisions.declined_share, 0)} of applicants at threshold ${overview.threshold}`}
              />
              <StatCard
                label="Expected cost vs benchmark"
                icon={TrendingDown}
                value={`−${fmt.pct(costCut, 0)}`}
                sub={`per applicant, against ${overview.benchmark_model}`}
              />
              <StatCard
                label="Probability calibration"
                icon={Layers}
                value={fmt.num(evaluation.calibration[overview.final_model].ece, 3)}
                sub="expected calibration error on the test set"
              />
            </section>

            {/* Charts */}
            <section className="grid gap-6 xl:grid-cols-5">
              <Card className="xl:col-span-3">
                <CardHeader
                  eyebrow="Model comparison"
                  title="Cross-validated ROC-AUC, full feature set"
                  description="Same five folds for every model. Boosting leads; the interpretable benchmark closes much of the gap with engineered affordability features."
                  action={<Link to="/models" className="text-xs font-semibold text-accent hover:underline">Full leaderboard →</Link>}
                />
                <CardBody>
                  <LeaderboardMiniChart rows={models.leaderboard} highlight={overview.final_model} />
                </CardBody>
              </Card>
              <Card className="xl:col-span-2">
                <CardHeader
                  eyebrow="Test set"
                  title="Defaults caught by declining the riskiest first"
                  description="Cumulative gains on the 6,482 untouched test applicants."
                />
                <CardBody>
                  <GainsChart evaluation={evaluation} height={400} />
                </CardBody>
              </Card>
            </section>

            {/* Journey */}
            <section>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-overline text-accent uppercase">The journey</p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-text">Nine phases, one notebook</h2>
                </div>
                <Link to="/project" className="text-sm font-semibold text-accent hover:underline">
                  Explore every phase →
                </Link>
              </div>
              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PHASES.map((phase) => (
                  <li key={phase.id}>
                    <Link
                      to={`/project#${phase.id}`}
                      className="group flex h-full gap-4 rounded-md border border-border bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-accent-soft font-mono text-sm font-semibold text-accent">
                        {phase.number}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-text">{phase.title}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted">{phase.summary}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>

            {/* Dataset + caveats */}
            <section className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader eyebrow="Data" title="Credit risk dataset" />
                <CardBody className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {[
                    ['Raw rows', fmt.int(dataset.rows)],
                    ['After cleaning', fmt.int(dataset.clean_rows)],
                    ['Train / test', `${fmt.int(dataset.train_rows)} / ${fmt.int(dataset.test_rows)}`],
                    ['Default rate', fmt.pct(dataset.default_rate)],
                    ['Numeric features', dataset.numeric.length],
                    ['Categorical features', dataset.categorical.length],
                  ].map(([k, v]) => (
                    <div key={k as string}>
                      <p className="text-xs text-muted">{k}</p>
                      <p className="mt-0.5 font-semibold text-text tabular">{v}</p>
                    </div>
                  ))}
                  <div className="col-span-2 flex items-center gap-2 text-xs text-muted">
                    <Database className="size-3.5" /> Target: <code className="font-mono text-accent">{dataset.target}</code> (1 = default)
                  </div>
                </CardBody>
              </Card>
              <Card>
                <CardHeader eyebrow="Honest limits" title="What this model can't do" />
                <CardBody>
                  <ul className="space-y-3">
                    {overview.model_card.caveats.map((c) => (
                      <li key={c} className="flex gap-3 text-sm leading-relaxed text-muted">
                        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
                        {c}
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            </section>
          </div>
        )
      }}
    </ResultsGate>
  )
}
