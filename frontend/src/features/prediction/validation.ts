import type { ApplicantInput } from '@/types/results'

/** Same domain rule as the notebook's cleaning step and the API validator: nobody works or borrows before 14. */
export const EARLIEST_WORK_AGE = 14

export type FieldErrors = Partial<Record<keyof ApplicantInput, string>>

/** Client-side checks mirroring the API, so the form explains a problem instead of showing a 422. */
export function validateApplicant(a: ApplicantInput): FieldErrors {
  const errors: FieldErrors = {}
  const limit = a.person_age - EARLIEST_WORK_AGE
  if (a.person_age < 18 || a.person_age > 100) errors.person_age = 'Age must be between 18 and 100.'
  if (!(a.person_income > 0)) errors.person_income = 'Income must be positive.'
  if (!(a.loan_amnt > 0)) errors.loan_amnt = 'Loan amount must be positive.'
  if (a.person_emp_length != null && a.person_emp_length > limit)
    errors.person_emp_length = `At age ${a.person_age}, at most ${limit} years.`
  if (a.cb_person_cred_hist_length > limit)
    errors.cb_person_cred_hist_length = `At age ${a.person_age}, at most ${limit} years.`
  return errors
}
