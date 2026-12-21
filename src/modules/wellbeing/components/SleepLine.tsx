import { useLang } from '@/core/i18n'
import type { Sleep } from '../api/wellbeing'
import { clockOf, formatMinutes, lineSpan, minuteOf } from '../lib/sleep'
import { useWellbeingT } from '../i18n'
import s from './SleepLine.module.scss'

/**
 * A day's sleeps on a time line, from the evening before to the evening of
 * the day: each a bar where it was, midnight marked, so late nights and
 * broken ones show at a glance.
 */
export function SleepLine({ day, sleeps }: { day: string; sleeps: Sleep[] }) {
  const t = useWellbeingT()
  const { lang } = useLang()
  const { from, to } = lineSpan(day, sleeps)
  const at = (minute: number) => `${((minute - from) / (to - from)) * 100}%`
  const midnight = minuteOf(`${day}T00:00`)
  return (
    <div className={s.line}>
      <span className={s.midnight} style={{ left: at(midnight) }} aria-hidden />
      {sleeps.map((sl) => (
        <span
          key={sl.id}
          role="img"
          aria-label={t.sleepLabel(
            `${clockOf(sl.start)}–${clockOf(sl.end)}`,
            sl.wakings,
            formatMinutes(sl.awakeMinutes, lang),
          )}
          title={`${clockOf(sl.start)}–${clockOf(sl.end)}`}
          className={s.bar}
          style={{
            left: at(minuteOf(sl.start)),
            width: `calc(${at(minuteOf(sl.end))} - ${at(minuteOf(sl.start))})`,
          }}
        />
      ))}
    </div>
  )
}
