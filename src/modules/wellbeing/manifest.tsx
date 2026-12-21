import { Moon } from 'lucide-react'
import type { ModuleManifest } from '@/core/modules/types'
import { WellbeingPage } from './pages/lazy'
import { WellbeingHomeCard } from './WellbeingHomeCard'

/** Holat: the day's sleeps and its mood. */
export const wellbeing: ModuleManifest = {
  id: 'wellbeing',
  name: { uz: 'Holat', en: 'Wellbeing' },
  icon: Moon,
  basePath: '/wellbeing',
  pages: [{ label: { uz: 'Holat', en: 'Wellbeing' }, path: '/wellbeing', icon: Moon, end: true }],
  routes: [{ index: true, element: <WellbeingPage /> }],
  homeCard: WellbeingHomeCard,
}
