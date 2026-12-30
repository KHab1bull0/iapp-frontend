import { Clock, LayoutGrid, List, Orbit, Rows3, Target, type LucideIcon } from 'lucide-react'
import type { TodayView } from '@/modules/tasks/api/taskSettings'

/** Each view's mark, on its button and in the list. */
export const VIEW_ICONS: Record<TodayView, LucideIcon> = {
  cards: LayoutGrid,
  list: List,
  timeline: Clock,
  focus: Target,
  rings: Orbit,
  compact: Rows3,
}
