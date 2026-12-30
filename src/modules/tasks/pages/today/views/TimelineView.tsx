import { TaskRow } from '@/modules/tasks/components/TaskRow'
import { useTasksT } from '@/modules/tasks/i18n'
import { nowTime } from '@/modules/tasks/prayers/clock'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

type Entry = { time: string; key: string; node: React.ReactNode } | { time: string; key: 'now'; node: null }

/**
 * Today by the clock: what has no time apart on top, the rest down a time
 * line with the done ones in their place, and a "now" line where the
 * clock is.
 */
export function TimelineView({ now = nowTime(), ...p }: TodayViewProps & { now?: string }) {
  const t = useTasksT().todayViews.timeline
  const row = (task: TodayViewProps['due'][number]) => (
    <TaskRow
      key={task.id}
      task={task}
      today={p.today}
      busy={p.busy(task.id)}
      groupColor={p.groupColor(task)}
      measure={p.openMeasure(task)}
      onToggle={p.tick}
      onOpen={p.onOpen}
      onEdit={p.onEdit}
    />
  )
  const doneRow = (d: TodayViewProps['done'][number]) => (
    <TaskRow
      key={d.completionId}
      task={d.task}
      today={p.today}
      done
      busy={p.busy(d.completionId)}
      groupColor={p.groupColor(d.task)}
      measure={p.doneMeasure(d)}
      onToggle={() => p.untick(d)}
      onOpen={p.onOpen}
      onEdit={p.onEdit}
    />
  )

  const allDay = [
    ...p.due.filter((x) => !x.dueTime).map(row),
    ...p.done.filter((d) => !d.task.dueTime).map(doneRow),
  ]
  const timed: Entry[] = [
    ...p.due.filter((x) => x.dueTime).map((x) => ({ time: x.dueTime!, key: x.id, node: row(x) })),
    ...p.done.filter((d) => d.task.dueTime).map((d) => ({ time: d.task.dueTime!, key: d.completionId, node: doneRow(d) })),
  ].sort((a, b) => a.time.localeCompare(b.time))
  // Before the first that is still to come: what's above it is past.
  const at = timed.findIndex((e) => e.time > now)
  timed.splice(at < 0 ? timed.length : at, 0, { time: now, key: 'now', node: null })

  return (
    <div className={s.stack}>
      {allDay.length > 0 && (
        <section className={s.section} aria-label={t.allDay}>
          <h2 className={s.label}>{t.allDay}</h2>
          <div className={s.card}>{allDay}</div>
        </section>
      )}
      <section className={s.section}>
        <h2 className={s.label}>{t.byTime}</h2>
        <ol className={s.timeline} aria-label={t.byTime}>
          {timed.map((e) =>
            e.key === 'now' ? (
              <li key="now" className={s.nowRow}>
                <span className={s.nowTime}>{e.time}</span>
                <span className={s.nowLine} aria-hidden />
                <span className={s.nowLabel}>{t.now}</span>
              </li>
            ) : (
              <li key={e.key} className={s.timeRow}>
                <span className={s.time}>{e.time}</span>
                <div className={s.slot}>{e.node}</div>
              </li>
            ),
          )}
        </ol>
      </section>
    </div>
  )
}
