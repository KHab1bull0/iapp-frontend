import { useState } from 'react'
import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown } from 'lucide-react'
import { fetchPrayerDays, fetchPrayerSettings, prayersKeys, type PrayerName } from '@/modules/tasks/api/prayers'
import type { Task } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import { nowTime } from '@/modules/tasks/prayers/clock'
import { PrayerTimeSheet, type PrayerTarget } from '@/modules/tasks/prayers/PrayerTimeSheet'
import { prayerTimes, type DayTimes } from '@/modules/tasks/prayers/times'
import { usePrayerMarks } from '@/modules/tasks/prayers/usePrayerMarks'
import { DoneRow, OpenRow } from './rows'
import { byClock } from './byClock'
import type { DoneItem, TodayViewProps } from './types'
import s from './Views.module.scss'

const ORDER: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

/**
 * The day split by the five prayers: each stretch opens with its prayer
 * (marked here while prayers are tracked) and holds the tasks timed in it;
 * untimed ones sit in the stretch it is now. A stretch gone by with all of
 * it done folds to a line.
 */
export function PrayersView({
  now = nowTime(),
  times,
  ...p
}: TodayViewProps & { now?: string; times?: DayTimes }) {
  const t = useTasksT()
  const v = t.todayViews.prayers
  const day = times ?? prayerTimes(p.today)
  const [opened, setOpened] = useState<number[]>([])
  const [editing, setEditing] = useState<PrayerTarget | null>(null)
  const change = usePrayerMarks()
  const { data: settings } = useQuery({ queryKey: prayersKeys.settings, queryFn: fetchPrayerSettings })
  const tracked = settings?.enabled === true
  const { data: days } = useQuery({
    queryKey: prayersKeys.days(p.today, p.today),
    queryFn: () => fetchPrayerDays(p.today, p.today),
    enabled: tracked,
  })
  const prayed = days?.[0]?.times

  // Before Fajr counts with Fajr's stretch: the night's first hours.
  const stretchOf = (time: string) => ORDER.reduce((at, k, i) => (time >= day[k] ? i : at), 0)
  const nowAt = stretchOf(now)
  const open: Task[][] = ORDER.map(() => [])
  const done: DoneItem[][] = ORDER.map(() => [])
  for (const task of p.due) open[task.dueTime ? stretchOf(task.dueTime) : nowAt].push(task)
  for (const item of p.done) done[item.task.dueTime ? stretchOf(item.task.dueTime) : nowAt].push(item)

  const chip = (k: PrayerName, i: number) => {
    if (!tracked) return null
    const name = t.prayers.names[k]
    const time = prayed?.[k] ?? null
    if (time) {
      return (
        <button
          type="button"
          className={clsx(s.prayerChip, s.prayerDone)}
          aria-label={t.prayers.prayedAt(name, time)}
          onClick={() => setEditing({ day: p.today, prayer: k, time })}
        >
          <Check size={12} strokeWidth={3} aria-hidden /> {time}
        </button>
      )
    }
    if (i === nowAt) {
      return (
        <button
          type="button"
          className={clsx(s.prayerChip, s.prayerMark)}
          aria-label={v.markLabel(name)}
          onClick={() => change({ day: p.today, prayer: k, time: nowTime() })}
        >
          {v.mark}
        </button>
      )
    }
    if (i < nowAt) {
      return (
        <button
          type="button"
          className={clsx(s.prayerChip, s.prayerMissed)}
          aria-label={t.prayers.missedLabel(name)}
          onClick={() => setEditing({ day: p.today, prayer: k, time: null })}
        >
          {v.missed}
        </button>
      )
    }
    return null
  }

  return (
    <div className={s.stack}>
      {ORDER.map((k, i) => {
        const entries = byClock(open[i], done[i])
        const folds = i < nowAt && open[i].length === 0 && done[i].length > 0 && !opened.includes(i)
        return (
          <section key={k} className={clsx(s.stretch, i === nowAt && s.stretchNow)} aria-label={v.after[k]}>
            <div className={s.stretchHead}>
              <h2 className={s.stretchTitle}>{v.after[k]}</h2>
              <span className={s.stretchTime}>
                {t.prayers.names[k]} · {day[k]}
              </span>
              {i === nowAt && <span className={s.nowTag}>{v.now}</span>}
              <span className={s.stretchChip}>{chip(k, i)}</span>
            </div>
            {folds ? (
              <button type="button" className={s.foldLine} onClick={() => setOpened((o) => [...o, i])}>
                <span className={s.good}>{v.foldDone(done[i].length)}</span>
                <ChevronDown size={16} aria-hidden />
              </button>
            ) : entries.length ? (
              <div className={s.card}>
                {entries.map((e) =>
                  e.kind === 'open' ? (
                    <OpenRow key={e.task.id} task={e.task} p={p} />
                  ) : (
                    <DoneRow key={e.item.completionId} item={e.item} p={p} />
                  ),
                )}
              </div>
            ) : (
              <p className={s.emptyLine}>{v.empty}</p>
            )}
          </section>
        )
      })}
      <p className={s.footnote}>{v.estimated}</p>
      <PrayerTimeSheet
        target={editing}
        onSave={(time) => editing && change({ day: editing.day, prayer: editing.prayer, time })}
        onUnmark={() => editing && change({ day: editing.day, prayer: editing.prayer, time: null })}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}
