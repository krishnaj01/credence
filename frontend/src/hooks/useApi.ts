import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api/endpoints'
import type { ApplicantInput, ResultBundles, SensitivityFeature } from '@/types/results'

export const queryKeys = {
  health: ['health'] as const,
  result: (name: keyof ResultBundles) => ['result', name] as const,
  prediction: (applicant: ApplicantInput) => ['prediction', applicant] as const,
  sensitivity: (applicant: ApplicantInput, feature: SensitivityFeature) => ['sensitivity', applicant, feature] as const,
}

/** One of the notebook's exported result bundles. They never change at runtime, so cache forever. */
export function useResult<K extends keyof ResultBundles>(name: K) {
  return useQuery({
    queryKey: queryKeys.result(name),
    queryFn: ({ signal }) => api.result(name, signal),
    staleTime: Infinity,
  })
}

export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => api.health(signal),
    refetchInterval: 30_000,
    retry: false,
  })
}

/** Live prediction for the current form; previous result stays visible while the next one loads. */
export function usePrediction(applicant: ApplicantInput | null) {
  return useQuery({
    queryKey: applicant ? queryKeys.prediction(applicant) : ['prediction', 'none'],
    queryFn: ({ signal }) => api.predict(applicant!, signal),
    enabled: applicant !== null,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  })
}

export function useSensitivity(applicant: ApplicantInput | null, feature: SensitivityFeature) {
  return useQuery({
    queryKey: applicant ? queryKeys.sensitivity(applicant, feature) : ['sensitivity', 'none'],
    queryFn: ({ signal }) => api.sensitivity(applicant!, feature, signal),
    enabled: applicant !== null,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  })
}
