import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SegmentedControl } from '@/core/components/ui/SegmentedControl'
import { fetchPrayerDays, fetchPrayerSettings, PRAYERS, prayersKeys } from '@/modules/tasks/api/prayers'
import { TaskRow } from '@/modules/tasks/components/TaskRow'
import { useTasksT } from '@/modules/tasks/i18n'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

type Filter = 'all' | 'habits' | 'once'

const R = [60, 46, 32]
const COLORS = ['var(--success-fill)', '#9b7bf0', '#e2b04a']

/** One ring of the three, from the outside in. */
function Arc({ i, value, max }: { i: number; value: number; max: number }) {
  const r = R[i]
  const c = 2 * Math.PI * r
  return (
    <>
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--border)" strokeWidth="10" />
      {value > 0 && (
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={COLORS[i]}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${(c * value) / Math.max(max, 1)} ${c}`}
          transform="rotate(-90 70 70)"
        />
      )}
    </>
  )
}

/**
 * The day in rings, from the outside in: tasks, habits and (while tracked)
 * prayers; under them the day's tasks, all or only habits or one-offs.
 */
export function RingsView(p: TodayViewProps) {
  const t = useTasksT().todayViews.rings
  const [filter, setFilter] = useState<Filter>('all')
  const { data: prayerSettings } = useQuery({ queryKey: prayersKeys.settings, queryFn: fetchPrayerSettings })
  const tracked = prayerSettings?.enabled === true
  const { data: prayerDays } = useQuery({
    queryKey: prayersKeys.days(p.today, p.today),
    queryFn: () => fetchPrayerDays(p.today, p.today),
    enabled: tracked,
  })
  const prayed = prayerDays?.[0] ? PRAYERS.filter((x) => prayerDays[0].times[x]).length : 0

  const all = p.due.length + p.done.length
  const habitsDue = p.due.filter((x) => x.isHabit).length
  const habitsDone = p.done.filter((d) => d.task.isHabit).length
  const rings = [
    { key: 'tasks', label: t.tasks, value: p.done.length, max: all },
    { key: 'habits', label: t.habits, value: habitsDone, max: habitsDue + habitsDone },
    ...(tracked ? [{ key: 'prayers', label: t.prayers, value: prayed, max: PRAYERS.length }] : []),
  ]

  const keep = (habit: boolean) => filter === 'all' || (filter === 'habits') === habit
  const due = p.due.filter((x) => keep(x.isHabit))
  const done = p.done.filter((d) => keep(d.task.isHabit))

  return (
    <div className={s.stack}>
      <section className={s.ringsCard} aria-label={t.label}>
        <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden>
          {rings.map((r, i) => (
            <Arc key={r.key} i={i} value={r.value} max={r.max} />
          ))}
        </svg>
        <dl className={s.legend}>
          {rings.map((r, i) => (
            <div key={r.key} className={s.legendRow}>
              <dt className={s.legendName}>
                <span className={s.legendDot} style={{ background: COLORS[i] }} aria-hidden />
                {r.label}
              </dt>
              <dd className={s.legendValue} data-ring={r.key}>
                {r.value}/{r.max}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <SegmentedControl
        value={filter}
        onChange={setFilter}
        label={t.filter}
        stretch
        size="sm"
        options={[
          { value: 'all', label: t.all },
          { value: 'habits', label: t.habitsOnly },
          { value: 'once', label: t.once },
        ]}
      />

      <ul className={s.plainList} aria-label={t.list}>
        {due.map((task) => (
          <li key={task.id}>
            <TaskRow
              task={task}
              today={p.today}
              busy={p.busy(task.id)}
              groupColor={p.groupColor(task)}
              measure={p.openMeasure(task)}
              onToggle={p.tick}
              onOpen={p.onOpen}
              onEdit={p.onEdit}
            />
          </li>
        ))}
        {done.map((d) => (
          <li key={d.completionId}>
            <TaskRow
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
          </li>
        ))}
      </ul>
    </div>
  )
}
