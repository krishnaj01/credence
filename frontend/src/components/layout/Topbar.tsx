import { Menu } from 'lucide-react'
import { useLocation } from 'react-router'
import { navigation } from '@/config/site'
import { useUiStore } from '@/stores/uiStore'
import { ApiStatus } from './ApiStatus'
import { ThemeToggle } from './ThemeToggle'

export function Topbar() {
  const openSidebar = useUiStore((s) => s.openSidebar)
  const { pathname } = useLocation()
  const current = navigation.flatMap((g) => g.items).find((i) => (i.to === '/' ? pathname === '/' : pathname.startsWith(i.to)))

  return (
    <header className="sticky top-0 z-30 flex h-(--topbar-height) items-center gap-3 border-b border-border bg-bg/75 px-4 backdrop-blur-xl sm:px-6 lg:px-10">
      <button type="button" onClick={openSidebar} className="rounded-sm p-2 text-muted hover:bg-surface-2 lg:hidden" aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      <p className="truncate text-sm font-semibold text-text">{current?.label ?? 'Not found'}</p>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <ApiStatus className="hidden sm:inline-flex" />
        <ThemeToggle />
      </div>
    </header>
  )
}
