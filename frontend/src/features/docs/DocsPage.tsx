import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ResultsGate } from '@/components/ResultsGate'
import { Badge } from '@/components/ui/Badge'
import { Callout } from '@/components/ui/Callout'
import { Card, CardBody } from '@/components/ui/Card'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/lib/cn'
import { featureName, fmt } from '@/lib/format'
import type { ModelCard, Overview } from '@/types/results'
import { site } from '@/config/site'

const SECTIONS = [
  { id: 'overview', title: 'Overview' },
  { id: 'quick-start', title: 'Quick start' },
  { id: 'architecture', title: 'Architecture' },
  { id: 'methodology', title: 'Methodology' },
  { id: 'model-card', title: 'Model card' },
  { id: 'api', title: 'API reference' },
  { id: 'configuration', title: 'Configuration' },
  { id: 'limitations', title: 'Limitations' },
  { id: 'glossary', title: 'Glossary' },
] as const

export default function DocsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Documentation"
        title={`How ${site.name} works`}
        description="Running the app, how the pieces fit together, the model card, and the API contract."
      />
      <ResultsGate names={['overview']}>{({ overview }) => <Docs overview={overview} />}</ResultsGate>
    </>
  )
}

/** Highlights the section currently in view in the table of contents. */
function useActiveSection() {
  const [active, setActive] = useState<string>(SECTIONS[0].id)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-80px 0px -65% 0px' },
    )
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])
  return active
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="text-xl font-bold tracking-tight text-text">
        <a href={`#${id}`} className="group inline-flex items-center gap-2">
          {title}
          <span className="text-faint opacity-0 transition-opacity group-hover:opacity-100">#</span>
        </a>
      </h2>
      <div className="space-y-4 text-sm leading-relaxed text-muted [&_:not(pre)>code]:rounded-xs [&_:not(pre)>code]:bg-surface-2 [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[12.5px] [&_:not(pre)>code]:text-text [&_strong]:text-text">
        {children}
      </div>
    </section>
  )
}

function Docs({ overview }: { overview: Overview }) {
  const active = useActiveSection()
  const card = overview.model_card

  return (
    <div className="grid gap-10 xl:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Documentation sections" className="hidden xl:block">
        <ol className="sticky top-24 space-y-1 border-l border-border">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={cn(
                  '-ml-px block border-l-2 py-1.5 pl-4 text-[13px] transition-colors',
                  active === s.id ? 'border-accent font-semibold text-text' : 'border-transparent text-muted hover:text-text',
                )}
              >
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Card>
        <CardBody className="max-w-4xl space-y-14 py-8 sm:px-10">
          <Section id="overview" title="Overview">
            <p>
              {site.name} is a full-stack showcase of a classical machine-learning credit-risk project. It predicts whether a
              personal-loan applicant will <strong>default</strong> (<code>loan_status = 1</code>) from eleven application fields, using
              the{' '}
              <a className="text-accent hover:underline" href={site.dataset.url} target="_blank" rel="noreferrer">
                {site.dataset.name}
              </a>{' '}
              from {site.dataset.source} (<code>{card.training_data.file}</code>, {fmt.int(overview.dataset.rows)} loans,{' '}
              {fmt.pct(overview.dataset.default_rate)} defaults).
            </p>
            <p>
              All analysis lives in one notebook, <code>credit_risk_modeling.ipynb</code>. Every number and chart in this app is exported
              from it, and the <Link className="text-accent hover:underline" to="/predict">Predict</Link> page serves the notebook's
              final model through a FastAPI backend.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { k: 'Final model', v: overview.final_model },
                { k: 'Test ROC-AUC', v: fmt.num(overview.test.final.roc_auc, 3) },
                { k: 'Decision threshold', v: String(overview.threshold) },
              ].map((x) => (
                <div key={x.k} className="rounded-md border border-border bg-surface-2/50 px-4 py-3">
                  <p className="text-[11px] text-muted">{x.k}</p>
                  <p className="font-semibold text-text tabular">{x.v}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section id="quick-start" title="Quick start">
            <p>
              Requirements: Python 3.12 and Node 20.19+ (or 22.12+). Run the API and the web app in two terminals, from the repository root.
            </p>
            <p className="font-semibold text-text">1 · Backend (FastAPI on port 8000)</p>
            <CodeBlock
              language="bash"
              code={`python3.12 -m venv .venv          # or: uv venv --python 3.12
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
uvicorn app.main:app --reload --port 8000`}
            />
            <p className="font-semibold text-text">2 · Frontend (Vite on port 5173)</p>
            <CodeBlock
              language="bash"
              code={`cd frontend
npm install
npm run dev                       # http://localhost:5173`}
            />
            <p>
              In development Vite proxies <code>/api</code> to <code>http://127.0.0.1:8000</code>, so no CORS setup is needed. Interactive
              API docs are at <code>http://localhost:8000/api/docs</code>.
            </p>
            <p className="font-semibold text-text">Tests and production build</p>
            <CodeBlock
              language="bash"
              code={`cd backend && pytest              # API tests
cd frontend && npm run build      # type-check + bundle into frontend/dist`}
            />
            <p className="font-semibold text-text">Refreshing results after changing the notebook</p>
            <CodeBlock
              language="bash"
              code={`python backend/scripts/export_notebook_results.py           # re-runs the notebook in memory
python backend/scripts/export_notebook_results.py --cache   # reuse the cached run in .cache/`}
            />
            <p>
              The export script runs the notebook's code cells in memory (the notebook file is never modified), writes the six JSON
              bundles to <code>backend/app/data/</code>, and copies the model saved by phase 9 into <code>backend/artifacts/</code>.
            </p>
          </Section>

          <Section id="architecture" title="Architecture">
            <p>
              The <code>backend/</code> and <code>frontend/</code> folders are self-contained: the backend ships its own copy of the model
              and the exported results, so either can be deployed on its own.
            </p>
            <CodeBlock
              language="tree"
              code={`credit_risk_ml/
├── credit_risk_modeling.ipynb      # the whole project: phases 1–9
├── models/                         # model saved by the notebook (phase 9)
├── backend/
│   ├── app/
│   │   ├── main.py                 # app factory, lifespan, middleware
│   │   ├── core/config.py          # settings (CREDIT_RISK_* env vars)
│   │   ├── api/routes/             # health · results · predict
│   │   ├── schemas/                # pydantic request / response models
│   │   ├── services/               # model + SHAP, results loader
│   │   └── data/                   # JSON bundles exported from the notebook
│   ├── artifacts/                  # model served by the API
│   ├── scripts/export_notebook_results.py
│   └── tests/
└── frontend/
    └── src/
        ├── app/                    # providers, router
        ├── components/             # layout, ui kit, charts (ECharts)
        ├── features/               # one folder per page
        ├── hooks/ · lib/ · stores/ # data fetching, helpers, zustand
        ├── styles/tokens.css       # design tokens: colours, type, radii
        └── types/`}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-md border border-border p-4">
                <p className="mb-2 font-semibold text-text">Backend</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>FastAPI with a lifespan hook that loads the model and builds the SHAP explainer once</li>
                  <li>Pydantic v2 validation, including the age − 14 rule for employment and credit history</li>
                  <li>Result bundles served with cache headers; GZip and CORS middleware</li>
                </ul>
              </div>
              <div className="rounded-md border border-border p-4">
                <p className="mb-2 font-semibold text-text">Frontend</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>React 19, React Router, TanStack Query for server state, zustand for theme and form state</li>
                  <li>Tailwind CSS v4 mapped onto CSS variables: one token file drives light and dark themes and every chart</li>
                  <li>Tree-shaken ECharts, lazy-loaded pages</li>
                </ul>
              </div>
            </div>
          </Section>

          <Section id="methodology" title="Methodology">
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <strong>Audit and cleaning:</strong> duplicates and impossible records removed ({fmt.int(overview.dataset.rows)} →{' '}
                {fmt.int(overview.dataset.clean_rows)} rows); a stratified 80/20 split is locked away before any analysis.
              </li>
              <li>
                <strong>EDA</strong> on the training split only: distributions, default rates, WoE / IV, correlation. See{' '}
                <Link className="text-accent hover:underline" to="/analysis">Data analysis</Link>.
              </li>
              <li>
                <strong>One evaluation harness:</strong> stratified 5-fold CV with identical folds and metrics (ROC-AUC, PR-AUC, KS, log loss,
                Brier) for every model.
              </li>
              <li>
                <strong>{overview.models_compared} models compared</strong>, from a dummy baseline to gradient boosting; differences checked with
                the Nadeau–Bengio corrected t-test. See <Link className="text-accent hover:underline" to="/models">Model comparison</Link>.
              </li>
              <li>
                <strong>Tuning, calibration and a cost-based threshold:</strong> a missed default is assumed{' '}
                {card.decision.cost_ratio_fn_to_fp}× as costly as a false decline (LGD {fmt.pct(card.decision.assumed_lgd, 0)} vs interest
                margin {fmt.pct(card.decision.assumed_interest_margin, 1)}), giving a threshold of {card.decision.threshold}.
              </li>
              <li>
                <strong>Interpretation</strong> with coefficients, permutation importance and SHAP; then one final look at the test set.
              </li>
            </ol>
          </Section>

          <Section id="model-card" title="Model card">
            <ModelCardView card={card} />
          </Section>

          <Section id="api" title="API reference">
            <p>
              Base path <code>/api</code>. Requests and responses are JSON. Invalid input returns <code>422</code> with field-level errors;
              <code>503</code> means the model file is missing.
            </p>
            <DataTable
              rows={[
                { method: 'GET', path: '/api/health', desc: 'Status, whether the model is loaded, threshold and version' },
                { method: 'GET', path: '/api/results/{name}', desc: 'One exported bundle: overview, analysis, models, interpretation, evaluation, schema' },
                { method: 'POST', path: '/api/predict', desc: 'Score one applicant: probability, decision, risk band and SHAP contributions' },
                { method: 'POST', path: '/api/predict/sensitivity', desc: 'P(default) as one numeric input sweeps its typical range' },
              ]}
              rowKey={(r) => r.path}
              caption="API endpoints"
              columns={[
                {
                  key: 'method',
                  header: 'Method',
                  sortable: false,
                  render: (r) => <Badge tone={r.method === 'GET' ? 'good' : 'accent'}>{r.method}</Badge>,
                },
                { key: 'path', header: 'Path', sortable: false, render: (r) => <span className="font-mono text-[12.5px]">{r.path}</span> },
                { key: 'desc', header: 'Description', sortable: false },
              ]}
            />
            <p className="font-semibold text-text">Score an applicant</p>
            <CodeBlock
              language="bash"
              code={`curl -X POST http://localhost:8000/api/predict \\
  -H 'Content-Type: application/json' \\
  -d '{
    "person_age": 26,
    "person_income": 62000,
    "person_emp_length": 4,
    "loan_amnt": 20000,
    "loan_int_rate": 10.38,
    "cb_person_cred_hist_length": 4,
    "person_home_ownership": "MORTGAGE",
    "loan_intent": "MEDICAL",
    "loan_grade": "B",
    "cb_person_default_on_file": "N"
  }'`}
            />
            <p>
              <code>person_emp_length</code> and <code>loan_int_rate</code> may be <code>null</code> (the model was trained with missing
              values). <code>loan_percent_income</code> is derived from amount and income, so it is not sent.
            </p>
            <DataTable
              rows={[
                { field: 'probability', desc: 'Predicted probability of default, 0–1' },
                { field: 'decision', desc: `"decline" if probability ≥ threshold (${card.decision.threshold}), otherwise "approve"` },
                { field: 'risk_band', desc: 'low (< threshold / 2), moderate (< threshold), elevated (< 0.5), high' },
                { field: 'base_value', desc: 'SHAP base value: the average log-odds of default' },
                { field: 'log_odds', desc: 'base_value + the sum of all contributions' },
                { field: 'contributions', desc: 'Every feature’s SHAP push in log-odds, largest first, with a readable label and value' },
                { field: 'reasons', desc: 'Up to three contributions that push most towards default' },
                { field: 'age_in_reasons', desc: 'true when age is one of the reasons, so the UI can flag it' },
              ]}
              rowKey={(r) => r.field}
              dense
              caption="Prediction response fields"
              columns={[
                { key: 'field', header: 'Field', sortable: false, render: (r) => <span className="font-mono text-[12.5px]">{r.field}</span> },
                { key: 'desc', header: 'Meaning', sortable: false, render: (r) => <span className="whitespace-normal">{r.desc}</span> },
              ]}
            />
          </Section>

          <Section id="configuration" title="Configuration">
            <DataTable
              rows={[
                { name: 'CREDIT_RISK_MODEL_PATH', where: 'backend', desc: 'Model file (default backend/artifacts/credit_risk_xgb.pkl)' },
                { name: 'CREDIT_RISK_MODEL_CARD_PATH', where: 'backend', desc: 'Model card JSON (default backend/artifacts/model_card.json)' },
                { name: 'CREDIT_RISK_DATA_DIR', where: 'backend', desc: 'Exported result bundles (default backend/app/data)' },
                { name: 'CREDIT_RISK_CORS_ORIGINS', where: 'backend', desc: 'JSON list of allowed origins when the frontend is hosted elsewhere' },
                { name: 'VITE_API_URL', where: 'frontend', desc: 'API origin for production builds; empty means same origin' },
                { name: 'API_PROXY_TARGET', where: 'frontend (dev)', desc: 'Where the dev server proxies /api (default http://127.0.0.1:8000)' },
              ]}
              rowKey={(r) => r.name}
              dense
              caption="Environment variables"
              columns={[
                { key: 'name', header: 'Variable', sortable: false, render: (r) => <span className="font-mono text-[12.5px]">{r.name}</span> },
                { key: 'where', header: 'Used by', sortable: false },
                { key: 'desc', header: 'Purpose', sortable: false, render: (r) => <span className="whitespace-normal">{r.desc}</span> },
              ]}
            />
            <p>
              Backend variables can also go in <code>backend/.env</code>; see <code>backend/.env.example</code>.
            </p>
          </Section>

          <Section id="limitations" title="Limitations">
            <Callout kind="warn" title="A showcase, not a lending system">
              The model is trained on a public {site.dataset.source} dataset for learning and demonstration, and has not been validated for real credit decisions.
            </Callout>
            <ul className="list-disc space-y-2 pl-5">
              {card.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </Section>

          <Section id="glossary" title="Glossary">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {[
                ['ROC-AUC', 'Probability that a random defaulter is scored riskier than a random good borrower. 0.5 is chance, 1 is perfect.'],
                ['PR-AUC', 'Area under the precision–recall curve; more sensitive to performance on the minority (default) class.'],
                ['KS statistic', 'Largest gap between the score distributions of defaulters and good borrowers; a classic credit-scoring metric.'],
                ['Brier score', 'Mean squared error of the predicted probabilities; lower means better-calibrated probabilities.'],
                ['Calibration / ECE', 'Whether a predicted 20% really means 20% of such applicants default. ECE is the average gap.'],
                ['Recall', 'Share of actual defaults the model declines.'],
                ['Precision', 'Share of declined applicants who would actually have defaulted.'],
                ['WoE / IV', 'Weight of evidence: log ratio of good to bad borrowers in a bin. Information value sums it into one predictive-strength score.'],
                ['SHAP value', 'A feature’s additive push on one prediction, in log-odds; all pushes plus the base value equal the model’s score.'],
                ['LGD', 'Loss given default: the share of the loan lost when a borrower defaults.'],
              ].map(([term, def]) => (
                <div key={term}>
                  <dt className="font-semibold text-text">{term}</dt>
                  <dd>{def}</dd>
                </div>
              ))}
            </dl>
          </Section>
        </CardBody>
      </Card>
    </div>
  )
}

function ModelCardView({ card }: { card: ModelCard }) {
  const metricRows = (['roc_auc', 'pr_auc', 'ks', 'log_loss', 'brier'] as const).map((k) => ({
    metric: { roc_auc: 'ROC-AUC', pr_auc: 'PR-AUC', ks: 'KS', log_loss: 'Log loss', brier: 'Brier' }[k],
    cv: card.metrics_cv[k],
    test: card.metrics_test[k],
    bench: card.benchmark.metrics_test[k],
  }))
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: 'Model', v: card.model },
          { k: 'Trained', v: card.created },
          { k: 'Training rows', v: fmt.int(card.training_data.train_rows) },
          { k: 'Test rows', v: fmt.int(card.training_data.test_rows) },
        ].map((x) => (
          <div key={x.k} className="rounded-md border border-border bg-surface-2/50 px-4 py-3">
            <p className="text-[11px] text-muted">{x.k}</p>
            <p className="font-semibold text-text tabular">{x.v}</p>
          </div>
        ))}
      </div>
      <DataTable
        rows={metricRows}
        rowKey={(r) => r.metric}
        dense
        caption="Model card metrics"
        columns={[
          { key: 'metric', header: 'Metric', sortable: false },
          { key: 'cv', header: 'CV (train)', align: 'right', sortable: false, render: (r) => fmt.num(r.cv, 4) },
          { key: 'test', header: 'Test', align: 'right', sortable: false, render: (r) => fmt.num(r.test, 4) },
          { key: 'bench', header: `Benchmark test`, align: 'right', sortable: false, render: (r) => fmt.num(r.bench, 4) },
        ]}
      />
      <p>
        At the threshold of {card.decision.threshold} the model declines {fmt.pct(card.decisions_test.declined_share)} of test applicants
        and catches {fmt.pct(card.decisions_test.recall)} of defaults (precision {fmt.pct(card.decisions_test.precision)}). The benchmark
        is <strong>{card.benchmark.model}</strong> at threshold {card.benchmark.threshold}.
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <p className="mb-2 font-semibold text-text">Inputs</p>
          <div className="flex flex-wrap gap-1.5">
            {card.features.map((f) => (
              <Badge key={f}>{featureName(f)}</Badge>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 font-semibold text-text">Hyperparameters</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[12px]">
            {Object.entries(card.hyperparameters).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="text-muted">{k}</dt>
                <dd className="text-text tabular">{Number.isInteger(v) ? v : v.toFixed(3)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <p className="text-xs text-faint">
        Training data <code>{card.training_data.file}</code>, MD5 <code>{card.training_data.md5}</code>. Library versions:{' '}
        {Object.entries(card.versions)
          .map(([k, v]) => `${k} ${v}`)
          .join(' · ')}
        .
      </p>
    </div>
  )
}
