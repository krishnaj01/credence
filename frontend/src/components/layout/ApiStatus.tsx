import { useHealth } from '@/hooks/useApi'
import { cn } from '@/lib/cn'

/** Small live indicator: is the FastAPI backend reachable and is the model loaded? */
export function ApiStatus({ className }: { className?: string }) {
  const { data, isError, isPending } = useHealth()
  const state = isPending ? 'checking' : isError ? 'offline' : data?.model_loaded ? 'online' : 'degraded'
  const label = { checking: 'Connecting…', offline: 'API offline', online: 'API online', degraded: 'Model missing' }[state]
  const dot = {
    checking: 'bg-faint',
    offline: 'bg-bad',
    online: 'bg-good',
    degraded: 'bg-warn',
  }[state]
  return (
    <div
      className={cn('inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted', className)}
      title={data?.model ? `${data.model} · threshold ${data.threshold}` : label}
      role="status"
    >
      <span className="relative flex size-2">
        {state === 'online' && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', dot)} />}
        <span className={cn('relative inline-flex size-2 rounded-full', dot)} />
      </span>
      {label}
    </div>
  )
}
