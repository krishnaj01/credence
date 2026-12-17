import { Link } from 'react-router'
import { site } from '@/config/site'

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={`${site.name} home`}>
      <span className="grid size-8 place-items-center rounded-sm gradient-accent text-on-accent shadow-md">
        <svg viewBox="0 0 64 64" className="size-5" aria-hidden>
          <path d="M14 44 L27 29 L36 36 L50 19" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="50" cy="19" r="5" fill="currentColor" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-bold tracking-tight text-text">{site.name}</span>
        <span className="block text-[10px] font-medium text-faint">{site.tagline}</span>
      </span>
    </Link>
  )
}
