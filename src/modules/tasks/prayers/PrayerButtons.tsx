import clsx from 'clsx'
import { Check } from 'lucide-react'
import { PRAYERS, type PrayerName, type PrayerTimes } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './Prayers.module.scss'

/**
 * A day's five prayers side by side: a prayed one shows its time, an
 * unmarked one a dash (red once the day has passed).
 */
export function PrayerButtons({
  times,
  past,
  compact,
  onPick,
}: {
  times: PrayerTimes
  /** The day has passed: unmarked ones were missed. */
  past?: boolean
  compact?: boolean
  onPick: (prayer: PrayerName) => void
}) {
  const t = useTasksT()
  return (
    <div className={clsx(s.buttons, compact && s.compact)}>
      {PRAYERS.map((p) => {
        const time = times[p]
        const name = t.prayers.names[p]
        return (
          <button
            key={p}
            type="button"
            className={clsx(s.prayer, time ? s.prayed : past && s.missed)}
            aria-label={time ? t.prayers.prayedAt(name, time) : past ? t.prayers.missedLabel(name) : t.prayers.notYet(name)}
            onClick={() => onPick(p)}
          >
            <span className={s.name}>{name}</span>
            <span className={s.time}>
              {time ? (
                <>
                  <Check size={12} strokeWidth={3} aria-hidden />
                  {time}
                </>
              ) : (
                '—'
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
