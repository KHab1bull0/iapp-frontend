import { useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, CalendarDays, TrendingUp } from 'lucide-react'
import { useToday } from '@/core/hooks/useToday'
import { fetchTaskStats, fetchTaskTrend, tasksKeys, type Task } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { HeatmapSkeleton, LoadingLabel } from '@/modules/tasks/components/skeletons'
import { Heatmap } from './Heatmap'
import { TrendChart } from './TrendChart'
import { AmountChart } from './AmountChart'
import sw from '../ViewSwitch.module.scss'
import s from './TaskStats.module.scss'
import { SKELETONS, skeletonClass } from '@/core/lib/skeletons'

/** The activity card in outline: its head and the heatmap. */
function ActivitySkeleton() {
  return (
    <div className={s.group}>
      <Skeleton height="var(--lh-caption)" width="40%" />
      <HeatmapSkeleton />
    </div>
  )
}

/** The card in outline, for the task page while the task itself still loads (the page says "Loading"). */
export function TaskStatsSkeleton() {
  const t = useTasksT()
  return (
    <section className={skeletonClass(s.card)} aria-label={t.stats.region} aria-busy="true">
      {SKELETONS && <ActivitySkeleton />}
    </section>
  )
}

/**
 * A task's record: its activity (the heatmap), with the number of days it
 * was done across from the heading. While the numbers load, the same card
 * in outline.
 */
type StatKind = 'calendar' | 'trend' | 'amount'
const KIND_KEY = 'iapp-task-stat-view'

function loadKind(): StatKind {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KIND_KEY) ?? '"calendar"')
    return v === 'trend' || v === 'amount' ? v : 'calendar'
  } catch {
    return 'calendar'
  }
}

function saveKind(kind: StatKind) {
  try {
    localStorage.setItem(KIND_KEY, JSON.stringify(kind))
  } catch {
    // Private mode or full storage: the choice holds for this visit.
  }
}

/**
 * A task's record, of two kinds picked by a chip after "Activity" (kept on
 * this device): the calendar heatmap with the days done, or the trend, its
 * running score as a line, with the score now.
 */
// `task`: its unit offers the Amount kind (a measured task). `flat`: no card
// of its own, for inside an unfolded task (a list line or a card). `actions`:
// put in the heading's place, across from the kind chip (the unfolded task's
// Edit / Details; its days done are then among its facts).
export function TaskStatsCard({
  taskId,
  task,
  flat = false,
  actions,
}: {
  taskId: string
  task?: Task
  flat?: boolean
  actions?: ReactNode
}) {
  const t = useTasksT()
  const today = useToday()
  const [picked, setKind] = useState<StatKind>(loadKind)
  // Amount only for a measured task; picked for one, the others fall back to the calendar.
  const unit = task?.unit ?? null
  const kind: StatKind = picked === 'amount' && !unit ? 'calendar' : picked
  const pick = (k: StatKind) => {
    setKind(k)
    saveKind(k)
  }
  const { data, isError } = useQuery({
    queryKey: tasksKeys.stats(taskId, today),
    queryFn: () => fetchTaskStats(taskId, today),
  })
  const { data: trend } = useQuery({
    queryKey: tasksKeys.trend(taskId, today),
    queryFn: () => fetchTaskTrend(taskId, today),
    enabled: kind === 'trend',
  })

  // No record to show: the actions still have their place.
  if (isError) {
    return actions ? (
      <section className={flat ? s.flat : s.card} aria-label={t.stats.region}>
        <div className={s.groupHead}>{actions}</div>
      </section>
    ) : null
  }

  const kinds = [
    { k: 'calendar' as const, icon: CalendarDays, label: t.stats.kindCalendar },
    { k: 'trend' as const, icon: TrendingUp, label: t.stats.kindTrend },
    ...(unit ? [{ k: 'amount' as const, icon: BarChart3, label: t.stats.kindAmount }] : []),
  ]

  return (
    <section className={flat ? s.flat : s.card} aria-label={t.stats.region} aria-busy={data ? undefined : true}>
      {!data && <LoadingLabel />}
      {!data ? (
        // The actions are usable while the numbers load.
        actions ? (
          <div className={s.group}>
            <div className={s.groupHead}>{actions}</div>
          </div>
        ) : (
          <ActivitySkeleton />
        )
      ) : (
        <div className={s.group}>
          {/* "Activity · N days" on the left, the kind chip on the right. */}
          <div className={s.groupHead}>
            {actions ?? <h2 className={s.groupLabel}>{t.stats.activityDays(data.total)}</h2>}
            <div className={clsx(sw.switch, s.kindSwitch)} role="group" aria-label={t.stats.kind}>
                {kinds.map(({ k, icon: Icon, label }) => (
                  <button
                    key={k}
                    type="button"
                    className={clsx(sw.option, kind === k && sw.on)}
                    aria-pressed={kind === k}
                    aria-label={label}
                    title={label}
                    onClick={() => pick(k)}
                  >
                    <Icon size={15} aria-hidden />
                  </button>
                ))}
            </div>
          </div>
          {kind === 'amount' && unit ? (
            <AmountChart days={data.daily} unit={unit} />
          ) : kind === 'trend' ? (
            trend ? (
              <TrendChart points={trend.points} />
            ) : (
              <LoadingLabel />
            )
          ) : data.total === 0 ? (
            <div className={s.empty}>
              <div className={s.emptyTitle}>{t.stats.notDoneYet}</div>
              <div className={s.emptySub}>{t.stats.notDoneYetSub}</div>
            </div>
          ) : (
            <Heatmap days={data.daily} compact single />
          )}
        </div>
      )}
    </section>
  )
}
