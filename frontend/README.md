# Credence: frontend

React 19 + TypeScript + Vite web app for the credit-risk project. See the root `README.md` to run it with the backend.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to http://127.0.0.1:8000
npm run build    # type-check and bundle into dist/
```

- `src/styles/tokens.css`: design tokens (colours, type, radii) for the light and dark themes. Tailwind utilities and all charts read these.
- `src/features/`: one folder per page; `src/components/`: layout, UI kit and ECharts wrappers.
- `src/stores/`: zustand stores (theme, prediction form); server data goes through TanStack Query (`src/hooks/useApi.ts`).
- `.env.example`: `VITE_API_URL` for production builds, `API_PROXY_TARGET` for the dev proxy.
