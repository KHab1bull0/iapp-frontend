import type { PrefetchContext } from '@/core/modules/types'
import { currentMonth } from '@/core/lib/format'
import { fetchDashboard } from './api/stats'
import { fetchCategories } from './api/categories'
import { loadStatistics, loadTransactions } from './pages/lazy'

// Each menu page's code and first data, under the keys the page itself reads.

export function prefetchStatistics({ qc }: PrefetchContext): void {
  void loadStatistics()
  const month = currentMonth()
  void qc.prefetchQuery({ queryKey: ['dashboard', month], queryFn: () => fetchDashboard(month) })
}

// The list itself depends on the filters kept for the visit, so only its code
// and the categories go ahead; its rows come with the page.
export function prefetchTransactions({ qc }: PrefetchContext): void {
  void loadTransactions()
  void qc.prefetchQuery({ queryKey: ['categories'], queryFn: fetchCategories })
}
