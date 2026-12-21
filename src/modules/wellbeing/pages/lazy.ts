import { lazy } from 'react'

export const WellbeingPage = lazy(() => import('./WellbeingPage').then((m) => ({ default: m.WellbeingPage })))
