import { useState } from 'react'
import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { addDaysYmd } from '@/core/lib/format'
import { fetchOverallStats, fetchToday, tasksKeys } from '@/modules/tasks/api/tasks'
import { TaskRow } from '@/modules/tasks/components/TaskRow'
import { useTasksT } from '@/modules/tasks/i18n'
import { DoneRow, OpenRow } from './rows'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

/**
 * The week on top, Monday to Sunday, with how much was done each day;
 * today chosen, its tasks to tick. Another day shows what was done then and
 * what was planned, to look at.
 */
export function WeekView(p: TodayViewProps) {
  const t = useTasksT()
  const v = t.todayViews.week
  const weekdays = t.todayViews.habits.weekdays
  const back = (new Date(`${p.today}T00:00:00Z`).getUTCDay() + 6) % 7
  const monday = addDaysYmd(p.today, -back)
  const week = Array.from({ length: 7 }, (_, i) => addDaysYmd(monday, i))
  const [picked, setPicked] = useState(p.today)
  // Same key as the desktop rail's activity, so the two share one request.
  const { data: stats } = useQuery({
    queryKey: tasksKeys.overallStats(p.today),
    queryFn: () => fetchOverallStats(p.today),
  })
  const counts = new Map((stats?.daily ?? []).map((d) => [d.day, d.count]))
  const other = picked !== p.today
  const { data: then } = useQuery({
    queryKey: tasksKeys.today(picked),
    queryFn: () => fetchToday(picked),
    enabled: other,
  })

  const look = (task: TodayViewProps['due'][number], done = false) => (
    <TaskRow
      key={task.id}
      task={task}
      today={p.today}
      done={done}
      groupColor={p.groupColor(task)}
      onOpen={p.onOpen}
      onEdit={p.onEdit}
    />
  )

  return (
    <div className={s.stack}>
      <div className={s.strip} role="group" aria-label={v.label}>
        {week.map((day, i) => {
          const n = day === p.today ? p.done.length : (counts.get(day) ?? 0)
          return (
            <button
              key={day}
              type="button"
              className={clsx(s.stripDay, day === picked && s.stripOn, day > p.today && s.stripFuture)}
              aria-pressed={day === picked}
              aria-label={`${weekdays[i]} ${Number(day.slice(8))} · ${v.doneCount(n)}`}
              onClick={() => setPicked(day)}
            >
              <span className={s.stripName}>{weekdays[i]}</span>
              <span className={s.stripNum}>{Number(day.slice(8))}</span>
              <span className={clsx(s.stripDot, n > 0 && s.stripDotOn)} aria-hidden />
            </button>
          )
        })}
      </div>

      {!other ? (
        <div className={s.card}>
          {p.due.map((task) => (
            <OpenRow key={task.id} task={task} p={p} />
          ))}
          {p.done.map((item) => (
            <DoneRow key={item.completionId} item={item} p={p} />
          ))}
        </div>
      ) : (
        <>
          {then && then.doneToday.length > 0 && (
            <section className={s.section}>
              <h2 className={s.label}>{v.done}</h2>
              <div className={s.card}>{then.doneToday.map((d) => look(d.task, true))}</div>
            </section>
          )}
          {then && then.today.length > 0 && (
            <section className={s.section}>
              <h2 className={s.label}>{v.planned}</h2>
              <div className={s.card}>{then.today.map((task) => look(task))}</div>
            </section>
          )}
          {then && then.doneToday.length + then.today.length === 0 && <p className={s.emptyLine}>{v.nothing}</p>}
          <button type="button" className={s.ghost} onClick={() => setPicked(p.today)}>
            {v.back}
          </button>
        </>
      )}
    </div>
  )
}
