import { useQueries } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ErrorState, PageSkeleton } from '@/components/ui/States'
import { queryKeys } from '@/hooks/useApi'
import { api } from '@/lib/api/endpoints'
import type { ResultBundles } from '@/types/results'

interface ResultsGateProps<K extends keyof ResultBundles> {
  names: K[]
  children: (data: Pick<ResultBundles, K>) => ReactNode
  fallback?: ReactNode
}

/** Loads several exported result bundles in parallel and renders once all are available. */
export function ResultsGate<K extends keyof ResultBundles>({ names, children, fallback }: ResultsGateProps<K>) {
  const queries = useQueries({
    queries: names.map((name) => ({
      queryKey: queryKeys.result(name),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.result(name, signal),
      staleTime: Infinity,
    })),
  })

  const failed = queries.find((q) => q.isError)
  if (failed) return <ErrorState error={failed.error} onRetry={() => queries.forEach((q) => q.isError && q.refetch())} />
  if (queries.some((q) => q.isPending)) return <>{fallback ?? <PageSkeleton />}</>

  const data = Object.fromEntries(names.map((name, i) => [name, queries[i].data])) as Pick<ResultBundles, K>
  return <>{children(data)}</>
}
