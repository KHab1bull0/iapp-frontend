import { lazy } from 'react'

// Pages load on demand, so each module adds its own chunk instead of growing
// the bundle every installed PWA downloads first.
export const loadStatistics = () => import('./statistics')
export const loadTransactions = () => import('./transactions')

export const DashboardPage = lazy(() => loadStatistics().then((m) => ({ default: m.DashboardPage })))
export const TransactionsPage = lazy(() => loadTransactions().then((m) => ({ default: m.TransactionsPage })))
export const TransactionFormPage = lazy(() =>
  import('./transactions').then((m) => ({ default: m.TransactionFormPage })),
)
export const FinanceSettingsLayout = lazy(() =>
  import('./settings').then((m) => ({ default: m.FinanceSettingsLayout })),
)
export const FinanceSettingsIndex = lazy(() =>
  import('./settings').then((m) => ({ default: m.FinanceSettingsIndex })),
)
export const CategoriesPage = lazy(() => import('./settings').then((m) => ({ default: m.CategoriesPage })))
export const CategoryFormPage = lazy(() =>
  import('./settings').then((m) => ({ default: m.CategoryFormPage })),
)
export const ParentFormPage = lazy(() =>
  import('./settings').then((m) => ({ default: m.ParentFormPage })),
)
export const RatePage = lazy(() => import('./settings').then((m) => ({ default: m.RatePage })))
export const PrivacyPage = lazy(() => import('./settings').then((m) => ({ default: m.PrivacyPage })))
