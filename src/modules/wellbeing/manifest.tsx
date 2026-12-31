import { ChartLine, Moon } from 'lucide-react'
import type { ModuleManifest } from '@/core/modules/types'
import { OverviewPage, WellbeingPage } from './pages/lazy'
import { WellbeingHomeCard } from './WellbeingHomeCard'
import { prefetchOverview, prefetchWellbeing } from './prefetch'

/** Holat: the day's sleeps and its mood. */
export const wellbeing: ModuleManifest = {
  id: 'wellbeing',
  name: { uz: 'Holat', en: 'Wellbeing' },
  icon: Moon,
  basePath: '/wellbeing',
  // Second on the phone's bottom bar, right after Home.
  bottomNavOrder: 0,
  // Insights listed first; the module still opens on the day itself (its index).
  pages: [
    // Sleep, mood and tasks done on one chart.
    { label: { uz: 'Tahlil', en: 'Insights' }, path: '/wellbeing/overview', icon: ChartLine, prefetch: prefetchOverview },
    { label: { uz: 'Holat', en: 'Wellbeing' }, path: '/wellbeing', icon: Moon, end: true, prefetch: prefetchWellbeing },
  ],
  routes: [
    { index: true, element: <WellbeingPage /> },
    { path: 'overview', element: <OverviewPage /> },
  ],
  homeCard: WellbeingHomeCard,
}
