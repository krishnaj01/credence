/** Shapes of the JSON bundles exported from the notebook (backend/scripts/export_notebook_results.py). */

export type MetricKey = 'roc_auc' | 'pr_auc' | 'ks' | 'log_loss' | 'brier'
export type Metrics = Record<MetricKey, number>
export type Matrix = (number | null)[][]

export interface ModelCard {
  model: string
  created: string
  training_data: { file: string; md5: string; train_rows: number; test_rows: number; train_default_rate: number }
  features: string[]
  hyperparameters: Record<string, number>
  decision: { threshold: number; cost_ratio_fn_to_fp: number; assumed_lgd: number; assumed_interest_margin: number }
  metrics_cv: Metrics
  metrics_test: Metrics
  decisions_test: DecisionMetrics
  benchmark: { model: string; threshold: number; metrics_test: Metrics }
  caveats: string[]
  versions: Record<string, string>
}

export interface DecisionMetrics {
  threshold: number
  precision: number
  recall: number
  f1: number
  declined_share: number
  cost: number
}

export interface Overview {
  dataset: {
    rows: number
    columns: number
    features: number
    default_rate: number
    clean_rows: number
    train_rows: number
    test_rows: number
    numeric: string[]
    categorical: string[]
    target: string
  }
  cleaning: { step: string; rows_after: number; rows_removed: number }[]
  models_compared: number
  final_model: string
  benchmark_model: string
  threshold: number
  benchmark_threshold: number
  cost_ratio: number
  test: {
    final: Metrics
    benchmark: Metrics
    final_cv: Metrics
    decisions: DecisionMetrics
    benchmark_decisions: DecisionMetrics
    roc_auc_ci: { '2.5%': number; median: number; '97.5%': number }
  }
  model_card: ModelCard
}

export interface RateRow {
  n: number
  default_rate: number
}

export interface Analysis {
  overall_default_rate: number
  target: { repaid: number; default: number }
  missing: {
    column: string
    n_missing: number
    pct_missing: number
    default_rate_missing: number
    default_rate_present: number
    p_value: number
  }[]
  duplicates: number
  rule_violations: Record<string, number>
  distributions: Record<
    string,
    {
      edges: number[]
      log10: boolean
      repaid: number[]
      default: number[]
      stats: Record<string, number>
    }
  >
  rate_by_bin: Record<string, (RateRow & { label: string })[]>
  rate_by_category: Record<string, (RateRow & { category: string })[]>
  home_grade_rate: { rows: string[]; cols: string[]; values: Matrix }
  spearman: { labels: string[]; values: Matrix }
  vif: Record<string, number>
  iv: { feature: string; IV: number; strength: string }[]
  woe_grade: { bin: string; good: number; bad: number; woe: number; iv_part: number }[]
  woe_income: { bin: string; good: number; bad: number; woe: number; iv_part: number }[]
  single_feature_auc: Record<string, number>
  grade_rate_box: { grade: string; min: number; '25%': number; '50%': number; '75%': number; max: number }[]
  home_lti: { rows: string[]; cols: string[]; rate: Matrix; count: Matrix }
  pca: { component: string; explained_var: number; cumulative: number }[]
}

export interface LeaderboardRow extends Metrics {
  model: string
  feature_set: string
  roc_auc_std: number
  pr_auc_std: number
  ks_std: number
  log_loss_std: number
  brier_std: number
  train_roc_auc: number
  overfit_gap: number
  fit_time_s: number
}

export interface Curve {
  x: number[]
  y: number[]
}

export interface StoreRow extends Partial<Metrics> {
  name: string
  feature_set: string
  roc_auc_std?: number
  train_roc_auc?: number
  overfit_gap?: number
}

export interface ThresholdRow {
  threshold: number
  precision: number
  recall: number
  f1: number
  declined_share: number
  TP: number
  FP: number
  FN: number
  TN: number
  cost: number
  [key: `cost_${number}`]: number
}

export interface Models {
  leaderboard: LeaderboardRow[]
  candidates: string[]
  roc: Record<string, Curve & { auc: number }>
  pr: Record<string, Curve>
  calibration: Record<string, { predicted: number[]; actual: number[]; ece: number }>
  gains: Record<string, number[]>
  fold_auc: Record<string, number[]>
  significance: {
    a: string
    b: string
    mean_auc_diff: number
    folds_won: number
    p_value: number
    significant: boolean
  }[]
  ablation: StoreRow[]
  class_weight: StoreRow[]
  c_sweep: StoreRow[]
  depth_sweep: StoreRow[]
  tuning: Record<
    string,
    {
      default_auc: number
      configs: ({ roc_auc: number; roc_auc_std: number; train_roc_auc: number; log_loss: number } & Record<string, number>)[]
      best_params: Record<string, number>
    }
  >
  calibration_methods: StoreRow[]
  threshold: {
    final_model: string
    benchmark_model: string
    chosen: number
    f1_best: number
    benchmark_chosen: number
    cost_ratio: number
    lgd: number
    interest_margin: number
    table: ThresholdRow[]
    benchmark_table: ThresholdRow[]
    sensitivity: ({ 'FN cost / FP cost': number } & Omit<DecisionMetrics, 'cost'>)[]
  }
}

export interface ShapExample {
  label: string
  probability: number
  oof_probability: number
  actual: number
  base_value: number
  contributions: { feature: string; value: string; shap: number }[]
  inputs: Record<string, number | string | null>
}

export interface Interpretation {
  coefficients: Record<string, number>
  relative_odds: Record<string, Record<string, number>>
  numeric_odds: Record<string, number | string | null>[]
  permutation: { models: string[]; rows: ({ feature: string } & Record<string, number>)[] }
  shap_base_value: number
  shap_mean_abs: Record<string, number>
  beeswarm: { feature: string; shap: number[]; value_pct: number[] }[]
  per_category: Record<string, Record<string, number>>
  dependence: Record<string, { lti: number[]; lti_shap: number[]; combined: number[] }>
  interactions: { a: string; b: string; strength: number }[]
  examples: ShapExample[]
  what_if: { loan_amnt: number; probability: number; loan_to_income: number }[]
  threshold: number
  age: {
    bands: { band: string; mean_shap: number; largest_push: number; applicants: number }[]
    declined: number
    age_reason_count: number
    age_reason_share: number
    with_vs_without: ({ model: string } & Metrics & { roc_auc_std: number })[]
  }
}

export interface Evaluation {
  test_rows: number
  test_default_rate: number
  comparison: ({ model: string; split: string } & Metrics)[]
  ci: { model: string; metric: string; '2.5%': number; median: number; '97.5%': number }[]
  decisions: ({ model: string; source: string } & DecisionMetrics)[]
  confusion: Record<string, { TN: number; FP: number; FN: number; TP: number; threshold: number }>
  calibration: Record<string, { predicted: number[]; actual: number[]; ece: number }>
  gains: Record<
    string,
    {
      decile: number
      applicants: number
      defaults: number
      default_rate: number
      min_score: number
      cum_pct_of_defaults: number
      lift: number
    }[]
  >
  outcome_profile: Record<string, number | string>[]
  segments: Record<
    string,
    { segment: string; applicants: number; default_rate: number; recall: number; false_decline_rate: number | null }[]
  >
  mean_push: ({ feature: string } & Record<string, number>)[]
  confident_misses: Record<string, number | string>[]
}

export interface NumericSpec {
  min: number
  max: number
  p01: number
  p99: number
  median: number
  integer: boolean
}

/** Interest-rate band and outcome per lender grade (training data). */
export interface GradeProfile {
  rate_min: number
  rate_q1: number
  rate_median: number
  rate_q3: number
  rate_max: number
  default_rate: number
  applicants: number
}

export interface Schema {
  numeric: Record<string, NumericSpec>
  derived: Record<string, { min: number; max: number }>
  grade_profile: Record<string, GradeProfile>
  categorical: Record<string, string[]>
  grade_order: string[]
  presets: { label: string; inputs: ApplicantInput }[]
}

export interface ApplicantInput {
  person_age: number
  person_income: number
  person_emp_length: number | null
  loan_amnt: number
  loan_int_rate: number | null
  cb_person_cred_hist_length: number
  person_home_ownership: string
  loan_intent: string
  loan_grade: string
  cb_person_default_on_file: 'Y' | 'N'
}

export interface Contribution {
  feature: string
  label: string
  value: string
  shap: number
}

/** An input outside the range seen in training: the model cannot extrapolate, so the score is unreliable. */
export interface RangeWarning {
  feature: string
  label: string
  value: number
  min: number
  max: number
}

export interface Prediction {
  model: string
  probability: number
  decision: 'approve' | 'decline'
  threshold: number
  risk_band: 'low' | 'moderate' | 'elevated' | 'high'
  base_value: number
  log_odds: number
  loan_to_income: number
  contributions: Contribution[]
  reasons: Contribution[]
  age_in_reasons: boolean
  out_of_range: RangeWarning[]
}

export type SensitivityFeature =
  | 'loan_amnt'
  | 'person_income'
  | 'loan_int_rate'
  | 'person_age'
  | 'person_emp_length'
  | 'cb_person_cred_hist_length'

export interface Sensitivity {
  feature: SensitivityFeature
  current_value: number | null
  threshold: number
  points: { value: number; probability: number }[]
}

export interface Health {
  status: string
  model_loaded: boolean
  model: string | null
  threshold: number | null
  results_available: string[]
  version: string
}

export interface ResultBundles {
  overview: Overview
  analysis: Analysis
  models: Models
  interpretation: Interpretation
  evaluation: Evaluation
  schema: Schema
}
