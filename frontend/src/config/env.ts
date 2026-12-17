/** Build-time configuration (Vite exposes VITE_* variables). */
export const env = {
  /** Base URL of the API. Empty by default: the Vite dev server proxies /api to the backend. */
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '',
}
