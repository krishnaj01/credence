import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** Active tab kept in the `?tab=` query parameter, so tabs are linkable and survive a refresh. */
export function useTabParam<T extends string>(values: readonly T[], fallback: T) {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') as T | null
  const tab = raw && values.includes(raw) ? raw : fallback
  const setTab = useCallback(
    (next: T) =>
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          if (next === fallback) p.delete('tab')
          else p.set('tab', next)
          return p
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams, fallback],
  )
  return [tab, setTab] as const
}
