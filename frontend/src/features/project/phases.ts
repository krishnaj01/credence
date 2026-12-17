import type { ResultBundles } from '@/types/results'
import { fmt } from '@/lib/format'

export type ProjectData = Pick<ResultBundles, 'overview' | 'analysis' | 'models' | 'interpretation' | 'evaluation'>

export interface Phase {
  id: string
  number: string
  title: string
  summary: string
  why: string
  steps: string[]
  /** Key results, computed from the notebook's exported numbers. */
  findings: (d: ProjectData) => string[]
}

const lb = (d: ProjectData, model: string, fs = 'full') => d.models.leaderboard.find((r) => r.model === model && r.feature_set === fs)

export const PHASES: Phase[] = [
  {
    id: 'audit',
    number: '01',
    title: 'Data audit & cleaning',
    summary: 'Duplicates, impossible values and informative missingness, handled before anything else.',
    why: 'Every later number depends on the rows we keep. Cleaning decisions are made once, explicitly, with domain rules (applicants are 18+, work starts at 14 at the earliest).',
    steps: [
      'Checked types, cardinality and the 78 / 22 class balance',
      'Tested whether missingness carries signal (chi-square)',
      'Applied domain rules and inspected every violating row',
      'Removed duplicates and impossible ages / employment lengths',
    ],
    findings: (d) => {
      const emp = d.analysis.missing.find((m) => m.column === 'person_emp_length')!
      return [
        `${fmt.int(d.overview.dataset.rows)} → ${fmt.int(d.overview.dataset.clean_rows)} rows (${fmt.int(d.overview.dataset.rows - d.overview.dataset.clean_rows)} removed)`,
        `Missing employment length defaults at ${fmt.pct(emp.default_rate_missing)} vs ${fmt.pct(emp.default_rate_present)}: kept and flagged, not dropped`,
        'A naive filter (emp_length < age) would have silently dropped those rows, because NaN comparisons are False',
      ]
    },
  },
  {
    id: 'eda',
    number: '02',
    title: 'Exploratory analysis',
    summary: 'Test split first, then distributions, default rates, correlations and WoE / IV.',
    why: 'The stratified 80/20 split is made before looking at the target, so nothing learned from test rows leaks into design choices.',
    steps: [
      'Default rate by quantile bin for every numeric feature',
      'Default rate per category; home ownership × grade interaction',
      'Spearman correlation and VIF for redundancy',
      'Weight of Evidence and Information Value per feature; exploratory PCA',
    ],
    findings: (d) => {
      const grade = d.analysis.rate_by_category.loan_grade
      const rate = (g: string) => grade.find((r) => r.category === g)!.default_rate
      const top = d.analysis.iv.slice(0, 3).map((r) => r.feature).join(', ')
      return [
        `Default rate jumps from ${fmt.pct(rate('C'), 0)} (grade C) to ${fmt.pct(rate('D'), 0)} (grade D)`,
        `Highest Information Value: ${top}`,
        'Grade and interest rate are set by the lender (Spearman ≈ 0.95): modelled with and without them',
      ]
    },
  },
  {
    id: 'cv',
    number: '03',
    title: 'Cross-validation & metrics',
    summary: 'Five fixed stratified folds and three families of metrics, shared by every model.',
    why: 'A single validation split moves ROC-AUC by several points just by changing its seed. Fixed folds make every comparison paired and fair.',
    steps: [
      'StratifiedKFold(5) with stored indices, reused by every experiment',
      'Ranking: ROC-AUC, PR-AUC, KS · Probability quality: log loss, Brier · Decisions: precision / recall at a threshold',
      'Two feature sets: full, and applicant-only (without lender grade and rate)',
      'Baselines: predict-the-default-rate and a one-feature logistic regression',
    ],
    findings: (d) => {
      const one = lb(d, 'LogReg: loan_percent_income only', 'loan_pct_income_only')
      return [
        'Dummy baseline: ROC-AUC 0.500, the floor every model must clear',
        one ? `One feature (loan % of income) already reaches ROC-AUC ${fmt.num(one.roc_auc, 3)}` : 'One-feature baseline recorded',
        'Every model is scored on identical folds, so differences can be tested for significance',
      ]
    },
  },
  {
    id: 'features',
    number: '04',
    title: 'Feature engineering & pipelines',
    summary: 'Custom scikit-learn transformers inside leak-proof pipelines.',
    why: 'Anything learned from data (medians, encodings, WoE) is fitted inside each training fold, never on the rows being scored.',
    steps: [
      'GradeMedianImputer fills missing rates with the median of the same grade',
      'CreditFeatures: exact loan-to-income, log income / amount, history-to-age, missingness flag',
      'WoE encoder and one-hot / ordinal grade encodings compared in an ablation',
      'Separate preprocessors for linear and tree models',
    ],
    findings: (d) => {
      const rows = d.models.ablation.filter((r) => r.feature_set === 'full')
      const get = (name: string) => rows.find((r) => r.name === name)
      const raw = get('A. raw')
      const onehot = get('B2. engineered, grade one-hot')
      const ordinal = get('B. engineered, grade ordinal')
      const bestPr = [...rows].sort((a, b) => (b.pr_auc ?? 0) - (a.pr_auc ?? 0))[0]
      return [
        `Logistic regression: raw ${fmt.num(raw?.roc_auc, 3)} → engineered ${fmt.num(onehot?.roc_auc, 3)} ROC-AUC`,
        `One-hot grade (${fmt.num(onehot?.roc_auc, 3)}) beats ordinal (${fmt.num(ordinal?.roc_auc, 3)}) for the linear model; ordinal is kept for trees`,
        `Best PR-AUC among linear variants: ${bestPr.name.replace(/^[A-Z]\d?\. /, '')} (${fmt.num(bestPr.pr_auc, 3)})`,
      ]
    },
  },
  {
    id: 'models',
    number: '05',
    title: 'Model progression',
    summary: 'Logistic regression → trees → bagging → boosting, all through the same harness.',
    why: 'Each step adds flexibility; the shared folds show exactly what that flexibility buys, and what it costs in overfitting.',
    steps: [
      'L1 / L2 / WoE logistic regression; PCA as a measured experiment',
      'Decision tree depth sweep (bias–variance)',
      'Random forest and extra trees (bagging)',
      'HistGradientBoosting, XGBoost, LightGBM, CatBoost',
    ],
    findings: (d) => {
      const xgb = lb(d, 'XGBoost')!
      const lr = lb(d, 'LogReg (L2)')!
      const pca = lb(d, 'LogReg + PCA (95% var)')
      return [
        `XGBoost ${fmt.num(xgb.roc_auc, 3)} vs logistic regression ${fmt.num(lr.roc_auc, 3)} ROC-AUC`,
        pca ? `PCA costs the linear model ${fmt.num(lr.roc_auc - pca.roc_auc, 3)} AUC: measured, not assumed` : 'PCA measured as an experiment',
        (() => {
          const [none, balanced] = d.models.class_weight
          return `Balanced class weights: ROC-AUC ${fmt.signed(balanced.roc_auc! - none.roc_auc!, 3)}, but Brier ${fmt.num(none.brier, 3)} → ${fmt.num(balanced.brier, 3)}: not used`
        })(),
      ]
    },
  },
  {
    id: 'evaluation',
    number: '06',
    title: 'Uniform evaluation',
    summary: 'Out-of-fold predictions, calibration, gains and corrected significance tests.',
    why: 'Averages hide a lot. Out-of-fold predictions let every model be compared on the same curves and on fold-paired significance tests.',
    steps: [
      'Pooled out-of-fold predictions for every candidate',
      'ROC, precision–recall, reliability diagram and expected calibration error',
      'Gains / lift table by risk decile',
      'Nadeau–Bengio corrected paired t-test between models',
    ],
    findings: (d) => {
      const sig = d.models.significance.find((s) => s.a === 'XGBoost' && s.b === 'LightGBM')
      const aff = lb(d, 'LogReg (L2) + affordability')
      return [
        sig ? `XGBoost vs LightGBM: p = ${fmt.num(sig.p_value, 2)}, a statistical tie` : 'Boosting models tie with each other',
        'Renters borrowing > 30% of income default 94–100% of the time: a cliff in the data',
        aff ? `Affordability features lift the benchmark to ${fmt.num(aff.roc_auc, 3)} ROC-AUC` : 'Affordability features lift the benchmark',
      ]
    },
  },
  {
    id: 'tuning',
    number: '07',
    title: 'Tuning, calibration & threshold',
    summary: 'Randomized search, a calibration check and a cost-based decision threshold.',
    why: 'A probability only becomes a decision at a threshold. Missing a defaulter costs far more than declining a good applicant, so 0.5 is the wrong cut-off.',
    steps: [
      '30-configuration randomized search per boosting model, same folds',
      'Platt and isotonic calibration compared with the raw model',
      'Threshold minimising expected cost: missed default ≈ LGD / interest ≈ 5× a false decline',
      'Sensitivity of the threshold to the assumed cost ratio',
    ],
    findings: (d) => {
      const tuned = d.models.significance.find((s) => s.a === 'XGBoost (tuned)' && s.b === 'XGBoost')
      const th = d.models.threshold
      const row = th.table.find((r) => r.threshold === th.chosen)!
      return [
        tuned ? `Tuning gain not significant (p = ${fmt.num(tuned.p_value, 2)}): the defaults were already near the plateau` : 'Tuning reached a plateau',
        'Calibration methods do not improve log loss or Brier: probabilities used as-is',
        `Cost-based threshold ${th.chosen}: recall ${fmt.pct(row.recall, 1)}, ${fmt.pct(row.declined_share, 1)} declined (out-of-fold)`,
      ]
    },
  },
  {
    id: 'interpretation',
    number: '08',
    title: 'Interpretation',
    summary: 'Coefficients, permutation importance and SHAP: globally and per applicant.',
    why: 'A credit model has to explain its decisions. Three methods that agree are far more convincing than one.',
    steps: [
      'Logistic regression coefficients as odds multipliers',
      'Grouped permutation importance on held-out folds',
      'SHAP values, dependence plots and interaction values',
      'Reason codes, a what-if and a check on age',
    ],
    findings: (d) => {
      const top = Object.keys(d.interpretation.shap_mean_abs).slice(0, 3)
      return [
        `Strongest SHAP drivers: ${top.join(', ')}`,
        'The model learned the renter loan-to-income cliff by itself',
        `Age is a top-3 decline reason for ${fmt.pct(d.interpretation.age.age_reason_share, 1)} of declines while adding ≈ 0.001 AUC`,
      ]
    },
  },
  {
    id: 'test',
    number: '09',
    title: 'Final test & packaging',
    summary: 'One look at the untouched test set, error analysis, saved pipeline.',
    why: 'The test set is used exactly once. Nothing is tuned afterwards, so the numbers are an honest estimate for new applicants.',
    steps: [
      'Test scores vs cross-validation estimates',
      'Bootstrap confidence intervals and paired model differences',
      'Decisions, calibration and gains on unseen data; error analysis with SHAP',
      'Pipeline + threshold saved with cloudpickle and a model card',
    ],
    findings: (d) => {
      const t = d.overview.test
      return [
        `Test ROC-AUC ${fmt.num(t.final.roc_auc, 3)} (95% CI ${fmt.num(t.roc_auc_ci['2.5%'], 3)}–${fmt.num(t.roc_auc_ci['97.5%'], 3)}) vs CV ${fmt.num(t.final_cv.roc_auc, 3)}`,
        `Recall ${fmt.pct(t.decisions.recall, 1)} at ${fmt.pct(t.decisions.declined_share, 1)} declined, as predicted from out-of-fold data`,
        'Missed defaulters look safe on every input: catching them needs new data, not new algorithms',
      ]
    },
  },
]
