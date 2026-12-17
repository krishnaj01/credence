import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ApplicantInput, SensitivityFeature } from '@/types/results'

/** The notebook's borderline applicant (phase 8.5): a good starting point that sits right at the threshold. */
export const DEFAULT_APPLICANT: ApplicantInput = {
  person_age: 26,
  person_income: 62000,
  person_emp_length: 4,
  loan_amnt: 20000,
  loan_int_rate: 10.38,
  cb_person_cred_hist_length: 4,
  person_home_ownership: 'MORTGAGE',
  loan_intent: 'MEDICAL',
  loan_grade: 'B',
  cb_person_default_on_file: 'N',
}

interface PredictionState {
  applicant: ApplicantInput
  sensitivityFeature: SensitivityFeature
  setField: <K extends keyof ApplicantInput>(key: K, value: ApplicantInput[K]) => void
  setApplicant: (applicant: ApplicantInput) => void
  setSensitivityFeature: (feature: SensitivityFeature) => void
  reset: () => void
}

/** Form state for the prediction page, kept across navigation and reloads. */
export const usePredictionStore = create<PredictionState>()(
  persist(
    (set) => ({
      applicant: DEFAULT_APPLICANT,
      sensitivityFeature: 'loan_amnt',
      setField: (key, value) => set((s) => ({ applicant: { ...s.applicant, [key]: value } })),
      setApplicant: (applicant) => set({ applicant }),
      setSensitivityFeature: (sensitivityFeature) => set({ sensitivityFeature }),
      reset: () => set({ applicant: DEFAULT_APPLICANT }),
    }),
    { name: 'credence-prediction' },
  ),
)
