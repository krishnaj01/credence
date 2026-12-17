import { ArrowUpRight, X } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, useLocation } from 'react-router'
import { navigation, site } from '@/config/site'
import { cn } from '@/lib/cn'
import { useUiStore } from '@/stores/uiStore'
import { GithubMark } from './GithubMark'
import { Logo } from './Logo'

export function Sidebar() {
  const open = useUiStore((s) => s.sidebarOpen)
  const close = useUiStore((s) => s.closeSidebar)
  const { pathname } = useLocation()

  useEffect(close, [pathname, close])

  return (
    <>
      <div
        aria-hidden
        onClick={close}
        className={cn(
          'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-(--sidebar-width) flex-col border-r border-border bg-bg-elevated/95 backdrop-blur-xl transition-transform duration-300 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-(--topbar-height) items-center justify-between px-5">
          <Logo />
          <button type="button" onClick={close} className="rounded-sm p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label="Close menu">
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {navigation.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-3 text-2xs font-semibold tracking-overline text-faint uppercase">{group.title}</p>
              <ul className="space-y-0.5">
                {group.items.map(({ to, label, icon: Icon, description }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={to === '/'}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center gap-3 rounded-sm px-3 py-2 transition-all duration-200',
                          isActive ? 'bg-accent-soft text-text' : 'text-muted hover:bg-surface-2 hover:text-text',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={cn(
                              'grid size-8 shrink-0 place-items-center rounded-xs border transition-colors',
                              isActive ? 'gradient-accent border-transparent text-on-accent shadow-sm' : 'border-border bg-surface text-muted group-hover:text-text',
                            )}
                          >
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-body-sm font-semibold">{label}</span>
                            <span className="block truncate text-caption text-faint">{description}</span>
                          </span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="m-3 rounded-md border border-border bg-surface p-4">
          <p className="text-xs font-semibold text-text">Built from one notebook</p>
          <p className="mt-1 text-caption leading-relaxed text-muted">
            Every number and chart is exported from <code className="text-accent">{site.repoNotebook}</code>.
          </p>
          <a
            href={site.repo.url}
            target="_blank"
            rel="noreferrer"
            className="group mt-3 flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-caption font-semibold text-muted transition-colors hover:border-accent hover:text-text"
          >
            <GithubMark className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{site.repo.label}</span>
            <ArrowUpRight className="size-3.5 shrink-0 text-faint transition-colors group-hover:text-accent" aria-hidden />
            <span className="sr-only">(source code on GitHub, opens in a new tab)</span>
          </a>
        </div>
      </aside>
    </>
  )
}
