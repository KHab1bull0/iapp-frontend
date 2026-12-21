import type { PrefetchContext } from '@/core/modules/types'
import { fetchDays, fetchOverview, wellbeingKeys } from './api/wellbeing'
import { addDays } from './lib/sleep'
import { HOLAT_DAYS, OVERVIEW_DAYS } from './lib/ranges'
import { loadOverview, loadWellbeing } from './pages/lazy'

// Each menu page's code and first data, under the keys the page itself reads.

export function prefetchWellbeing({ qc, today }: PrefetchContext): void {
  void loadWellbeing()
  const from = addDays(today, -(HOLAT_DAYS - 1))
  void qc.prefetchQuery({ queryKey: wellbeingKeys.days(from, today), queryFn: () => fetchDays(from, today) })
}

export function prefetchOverview({ qc, today }: PrefetchContext): void {
  void loadOverview()
  const from = addDays(today, -(OVERVIEW_DAYS - 1))
  void qc.prefetchQuery({ queryKey: wellbeingKeys.overview(from, today), queryFn: () => fetchOverview(from, today) })
}
