import { ButtonLink } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <p className="text-6xl font-bold gradient-text">404</p>
      <p className="text-muted">This page doesn't exist.</p>
      <ButtonLink to="/" variant="secondary">
        Back to overview
      </ButtonLink>
    </div>
  )
}
