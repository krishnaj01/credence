import { Suspense, useEffect } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { PageSkeleton } from '@/components/ui/States'
import { useThemeStore } from '@/stores/themeStore'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppShell() {
  const syncWithSystem = useThemeStore((s) => s.syncWithSystem)

  // Follow OS theme changes while the preference is "system"
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', syncWithSystem)
    return () => media.removeEventListener('change', syncWithSystem)
  }, [syncWithSystem])

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Sidebar />
      <div className="lg:pl-(--sidebar-width)">
        <Topbar />
        <main id="main" className="relative mx-auto w-full max-w-(--content-max) px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 grid-bg" aria-hidden />
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="mx-auto max-w-(--content-max) px-4 pb-10 text-xs text-faint sm:px-6 lg:px-10">
          Credit risk modelling project · scikit-learn, XGBoost, SHAP · FastAPI + React
        </footer>
      </div>
      <ScrollRestoration />
    </div>
  )
}
