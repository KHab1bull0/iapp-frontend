import { Suspense } from 'react'
import { ModuleCardBoundary } from '@/core/components/ModuleCardBoundary'
import { CardSkeleton } from '@/core/components/ui/PageSkeleton'
import { MODULES } from '@/modules/registry'
import { useText } from '@/core/i18n'
import { TodayInspiration } from './TodayInspiration'
import s from './HomePage.module.scss'

// The report's own order: money first, then the day's tasks, then the rest
// in menu order. The menu itself keeps the registry's order.
const HOME_FIRST = ['finance', 'tasks']
const homeRank = (id: string) => {
  const i = HOME_FIRST.indexOf(id)
  return i < 0 ? HOME_FIRST.length : i
}
const HOME_MODULES = [...MODULES].sort((a, b) => homeRank(a.id) - homeRank(b.id))

/** Today: the user's own words, then each module's card answering "what now?" for its part of the day. */
export function HomePage() {
  const text = useText()

  return (
    <div className={s.page}>
      <TodayInspiration />
      <div className={s.grid}>
        {HOME_MODULES.map(({ id, name, homeCard: Card }) =>
          Card ? (
            <ModuleCardBoundary key={id} moduleName={text(name)}>
              {/* A card whose code loads on its own holds its place, not the whole page. */}
              <Suspense fallback={<CardSkeleton />}>
                <Card />
              </Suspense>
            </ModuleCardBoundary>
          ) : null,
        )}
      </div>
    </div>
  )
}
