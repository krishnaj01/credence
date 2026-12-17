import { BarChart3, BookOpen, FlaskConical, Gauge, Home, Route, type LucideIcon } from 'lucide-react'

export const site = {
  name: 'Credence',
  tagline: 'Credit risk, explained',
  description: 'An end-to-end classical ML project that predicts loan default, from data audit to explained predictions.',
  repoNotebook: 'credit_risk_modeling.ipynb',
  repo: { label: 'krishnaj01/credence', url: 'https://github.com/krishnaj01/credence' },
  dataset: {
    name: 'Credit Risk Dataset',
    source: 'Kaggle',
    url: 'https://www.kaggle.com/datasets/laotse/credit-risk-dataset/',
  },
}

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  description: string
}

export const navigation: { title: string; items: NavItem[] }[] = [
  {
    title: 'Explore',
    items: [
      { to: '/', label: 'Overview', icon: Home, description: 'Headline results' },
      { to: '/project', label: 'Project journey', icon: Route, description: 'All nine phases' },
      { to: '/analysis', label: 'Data analysis', icon: BarChart3, description: 'EDA and data quality' },
      { to: '/models', label: 'Model comparison', icon: FlaskConical, description: 'Leaderboard to test set' },
    ],
  },
  {
    title: 'Use',
    items: [
      { to: '/predict', label: 'Predict', icon: Gauge, description: 'Score an applicant' },
      { to: '/docs', label: 'Documentation', icon: BookOpen, description: 'Method, API, model card' },
    ],
  },
]
