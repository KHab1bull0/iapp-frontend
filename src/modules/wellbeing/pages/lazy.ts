import { lazy } from 'react'

export const WellbeingPage = lazy(() => import('./WellbeingPage').then((m) => ({ default: m.WellbeingPage })))
export const OverviewPage = lazy(() => import('./OverviewPage').then((m) => ({ default: m.OverviewPage })))
