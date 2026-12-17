import { lazy } from 'react'
import { createBrowserRouter } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { NotFoundPage } from '@/features/not-found/NotFoundPage'

// Pages are code-split: each route downloads only its own code (and ECharts once, shared)
const HomePage = lazy(() => import('@/features/home/HomePage'))
const ProjectPage = lazy(() => import('@/features/project/ProjectPage'))
const AnalysisPage = lazy(() => import('@/features/analysis/AnalysisPage'))
const ModelsPage = lazy(() => import('@/features/models/ModelsPage'))
const PredictPage = lazy(() => import('@/features/prediction/PredictPage'))
const DocsPage = lazy(() => import('@/features/docs/DocsPage'))

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'project', element: <ProjectPage /> },
      { path: 'analysis', element: <AnalysisPage /> },
      { path: 'models', element: <ModelsPage /> },
      { path: 'predict', element: <PredictPage /> },
      { path: 'docs', element: <DocsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
