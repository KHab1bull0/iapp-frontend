import type { PrefetchContext } from '@/core/modules/types'
import { fetchTasks, fetchToday, tasksKeys } from './api/tasks'
import { fetchGroups } from './api/groups'
import { fetchPrayerDays, fetchPrayerSettings, prayersKeys } from './api/prayers'
import { loadAll, loadToday } from './pages/lazy'

// Each menu page's code and first data, under the keys the page itself reads.

export function prefetchToday({ qc, today }: PrefetchContext): void {
  void loadToday()
  void qc.prefetchQuery({ queryKey: tasksKeys.today(today), queryFn: () => fetchToday(today) })
  void qc.prefetchQuery({ queryKey: tasksKeys.groups, queryFn: fetchGroups })
  // The prayers card: whether it shows, and today's five.
  void qc.prefetchQuery({ queryKey: prayersKeys.settings, queryFn: fetchPrayerSettings })
  void qc.prefetchQuery({ queryKey: prayersKeys.days(today, today), queryFn: () => fetchPrayerDays(today, today) })
}

export function prefetchAll({ qc, today }: PrefetchContext): void {
  void loadAll()
  void qc.prefetchQuery({ queryKey: tasksKeys.list('active', today), queryFn: () => fetchTasks('active', today) })
  void qc.prefetchQuery({ queryKey: tasksKeys.list('paused', today), queryFn: () => fetchTasks('paused', today) })
  void qc.prefetchQuery({ queryKey: tasksKeys.groups, queryFn: fetchGroups })
}
