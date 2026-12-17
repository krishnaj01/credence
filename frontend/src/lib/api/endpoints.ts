import type { ApplicantInput, Health, Prediction, ResultBundles, Sensitivity, SensitivityFeature } from '@/types/results'
import { http } from './client'

export const api = {
  health: (signal?: AbortSignal) => http.get<Health>('/api/health', signal),
  result: <K extends keyof ResultBundles>(name: K, signal?: AbortSignal) =>
    http.get<ResultBundles[K]>(`/api/results/${name}`, signal),
  predict: (applicant: ApplicantInput, signal?: AbortSignal) => http.post<Prediction>('/api/predict', applicant, signal),
  sensitivity: (applicant: ApplicantInput, feature: SensitivityFeature, signal?: AbortSignal) =>
    http.post<Sensitivity>('/api/predict/sensitivity', { applicant, feature }, signal),
}
