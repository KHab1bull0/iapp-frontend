import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { fetchHabitsWeek, tasksKeys, type WeekCell } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import { DoneRow, OpenRow } from './rows'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

/**
 * Habits as a week of cells, Monday to Sunday: done, missed, not due, days
 * to come; today's cell ticks the habit (or takes it back). Under the grid,
 * today's one-off tasks.
 */
export function HabitsView(p: TodayViewProps) {
  const v = useTasksT().todayViews.habits
  const { data } = useQuery({ queryKey: tasksKeys.habitsWeek(p.today), queryFn: () => fetchHabitsWeek(p.today) })
  const todayAt = data ? daysBetween(data.weekStart, p.today) : -1
  const openOnce = p.due.filter((x) => !x.isHabit)
  const doneOnce = p.done.filter((d) => !d.task.isHabit)

  const tap = (id: string, state: WeekCell) => {
    if (state === 'today') {
      const task = p.due.find((x) => x.id === id)
      if (task) p.tick(task)
    } else if (state === 'done') {
      const item = p.done.find((d) => d.task.id === id)
      if (item) p.untick(item)
    }
  }

  return (
    <div className={s.stack}>
      <section className={s.gridCard}>
        {!data ? (
          <Skeleton height={160} />
        ) : data.habits.length === 0 ? (
          <p className={s.emptyLine}>{v.none}</p>
        ) : (
          <table className={s.habitGrid} aria-label={v.label}>
            <thead>
              <tr>
                <th scope="col" className={s.habitName}>
                  <span className={s.label}>{v.label}</span>
                </th>
                {v.weekdays.map((d, i) => (
                  <th key={d} scope="col" className={clsx(s.dayHead, i === todayAt && s.dayHeadToday)}>
                    {d}
                  </th>
                ))}
                <th scope="col" className={s.weekCount}>
                  <span className="sr-only">{v.week}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.habits.map((h) => (
                <tr key={h.id}>
                  <th scope="row" className={s.habitName}>
                    <span className={s.habitTitle}>{h.title}</span>
                    {h.dueTime && <span className={s.habitSub}>{h.dueTime}</span>}
                  </th>
                  {h.days.map((state, i) => {
                    const label = v.cell(h.title, v.weekdays[i], v.states[state])
                    return (
                      <td key={i} className={s.cellTd}>
                        {i === todayAt && (state === 'today' || state === 'done') ? (
                          <button
                            type="button"
                            className={clsx(s.cell, s.cellToday, state === 'done' && s.cellDone)}
                            aria-label={label}
                            disabled={p.busy(h.id)}
                            onClick={() => tap(h.id, state)}
                          >
                            {state === 'done' && <Check size={14} strokeWidth={3} aria-hidden />}
                          </button>
                        ) : (
                          <span className={clsx(s.cell, s[`cell_${state}`])} title={label}>
                            <span className="sr-only">{label}</span>
                          </span>
                        )}
                      </td>
                    )
                  })}
                  <td className={s.weekCount}>{h.done}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className={s.legendLine} aria-hidden>
          <span className={s.legendItem}>
            <span className={clsx(s.legendCell, s.cell_done)} />
            {v.legendDone}
          </span>
          <span className={s.legendItem}>
            <span className={clsx(s.legendCell, s.cell_missed)} />
            {v.legendMissed}
          </span>
          <span className={s.legendItem}>
            <span className={clsx(s.legendCell, s.cellToday)} />
            {v.legendToday}
          </span>
        </div>
      </section>

      {openOnce.length + doneOnce.length > 0 && (
        <section className={s.section} aria-label={v.once}>
          <h2 className={s.label}>{v.once}</h2>
          <div className={s.card}>
            {openOnce.map((task) => (
              <OpenRow key={task.id} task={task} p={p} />
            ))}
            {doneOnce.map((item) => (
              <DoneRow key={item.completionId} item={item} p={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
