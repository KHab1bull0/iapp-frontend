import { useState } from 'react'
import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, TrendingUp } from 'lucide-react'
import { useToday } from '@/core/hooks/useToday'
import { fetchTaskStats, fetchTaskTrend, tasksKeys, type Task } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { HeatmapSkeleton, LoadingLabel } from '@/modules/tasks/components/skeletons'
import { Heatmap } from './Heatmap'
import { TrendChart } from './TrendChart'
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
type StatKind = 'calendar' | 'trend'
const KIND_KEY = 'iapp-task-stat-view'

function loadKind(): StatKind {
  try {
    return JSON.parse(localStorage.getItem(KIND_KEY) ?? '"calendar"') === 'trend' ? 'trend' : 'calendar'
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

/** "+3", "0", "−2": the score with its sign. */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')

/**
 * A task's record, of two kinds picked by a chip after "Activity" (kept on
 * this device): the calendar heatmap with the days done, or the trend, its
 * running score as a line, with the score now.
 */
// `task` is kept for callers; the card needs only the id.
export function TaskStatsCard({ taskId }: { taskId: string; task?: Task }) {
  const t = useTasksT()
  const today = useToday()
  const [kind, setKind] = useState<StatKind>(loadKind)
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

  if (isError) return null

  const kinds = [
    { k: 'calendar' as const, icon: CalendarDays, label: t.stats.kindCalendar },
    { k: 'trend' as const, icon: TrendingUp, label: t.stats.kindTrend },
  ]
  const score = trend?.points.at(-1)?.value ?? 0

  return (
    <section className={s.card} aria-label={t.stats.region} aria-busy={data ? undefined : true}>
      {!data && <LoadingLabel />}
      {!data ? (
        <ActivitySkeleton />
      ) : (
        <div className={s.group}>
          <div className={s.groupHead}>
            <div className={s.groupTitle}>
              <h2 className={s.groupLabel}>{t.stats.activity}</h2>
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
            <span className={s.groupValue}>
              {kind === 'trend' ? (trend ? signed(score) : '') : t.stats.totalDays(data.total)}
            </span>
          </div>
          {kind === 'trend' ? (
            trend ? (
              <>
                <TrendChart points={trend.points} />
                <div className={s.trendHint}>{t.stats.trendHint}</div>
              </>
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
