import { CalendarDays, Clock, Columns3, Grid3x3, KanbanSquare, Orbit, Sunrise, type LucideIcon } from 'lucide-react'
import type { TodayView } from '@/modules/tasks/api/taskSettings'

/** Each view's mark, on its button and in the list. */
export const VIEW_ICONS: Record<TodayView, LucideIcon> = {
  timeline: Clock,
  prayers: Sunrise,
  rings: Orbit,
  habits: Grid3x3,
  groups: Columns3,
  week: CalendarDays,
  board: KanbanSquare,
}
