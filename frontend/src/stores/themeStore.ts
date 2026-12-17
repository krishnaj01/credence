import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const media = () => window.matchMedia('(prefers-color-scheme: dark)')
const resolve = (preference: ThemePreference): ResolvedTheme =>
  preference === 'system' ? (media().matches ? 'dark' : 'light') : preference

interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
  setPreference: (preference: ThemePreference) => void
  toggle: () => void
  syncWithSystem: () => void
}

function apply(theme: ResolvedTheme) {
  document.documentElement.dataset.theme = theme
}

/** Theme preference (persisted) and the theme actually applied to <html data-theme>. */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      preference: 'system',
      resolved: resolve('system'),
      setPreference: (preference) => {
        const resolved = resolve(preference)
        apply(resolved)
        set({ preference, resolved })
      },
      toggle: () => get().setPreference(get().resolved === 'dark' ? 'light' : 'dark'),
      syncWithSystem: () => {
        if (get().preference !== 'system') return
        const resolved = resolve('system')
        apply(resolved)
        set({ resolved })
      },
    }),
    {
      name: 'credence-theme', // read by the inline script in index.html to avoid a flash on load
      partialize: (state) => ({ preference: state.preference }),
      onRehydrateStorage: () => (state) => state?.setPreference(state.preference),
    },
  ),
)
