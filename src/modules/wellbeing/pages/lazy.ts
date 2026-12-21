import { lazy } from 'react'

export const loadWellbeing = () => import('./WellbeingPage')
export const loadOverview = () => import('./OverviewPage')

export const WellbeingPage = lazy(() => loadWellbeing().then((m) => ({ default: m.WellbeingPage })))
export const OverviewPage = lazy(() => loadOverview().then((m) => ({ default: m.OverviewPage })))
