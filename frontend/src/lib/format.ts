const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export const fmt = {
  int: (v: number | null | undefined) => (v == null ? '–' : integer.format(v)),
  compact: (v: number | null | undefined) => (v == null ? '–' : compact.format(v)),
  num: (v: number | null | undefined, digits = 3) => (v == null ? '–' : v.toFixed(digits)),
  pct: (v: number | null | undefined, digits = 1) => (v == null ? '–' : `${(v * 100).toFixed(digits)}%`),
  signed: (v: number | null | undefined, digits = 2) => (v == null ? '–' : `${v > 0 ? '+' : ''}${v.toFixed(digits)}`),
  money: (v: number | null | undefined) => (v == null ? '–' : `$${integer.format(v)}`),
  pValue: (v: number | null | undefined) => (v == null ? '–' : v < 0.001 ? '< 0.001' : v.toFixed(3)),
}

/** Turn snake_case column names into readable labels. */
export const FEATURE_NAMES: Record<string, string> = {
  person_age: 'Age',
  person_income: 'Income',
  person_emp_length: 'Employment length',
  loan_amnt: 'Loan amount',
  loan_int_rate: 'Interest rate',
  loan_percent_income: 'Loan % of income',
  cb_person_cred_hist_length: 'Credit history length',
  person_home_ownership: 'Home ownership',
  loan_intent: 'Loan purpose',
  loan_grade: 'Loan grade',
  cb_person_default_on_file: 'Prior default on file',
  emp_length_missing: 'Employment length unknown',
  loan_to_income: 'Loan-to-income',
  log_income: 'Income (log)',
  log_loan_amnt: 'Loan amount (log)',
  cred_hist_to_age: 'Credit history / age',
  grade_ordinal: 'Loan grade',
  high_lti_renter: 'Renter with LTI > 30%',
}

export function featureName(key: string) {
  if (FEATURE_NAMES[key]) return FEATURE_NAMES[key]
  return key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

export function titleCase(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase()
}
