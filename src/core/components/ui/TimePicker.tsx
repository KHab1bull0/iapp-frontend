import clsx from 'clsx'
import { Minus, Plus } from 'lucide-react'
import { useCoreT } from '@/core/i18n/useCoreT'
import s from './TimePicker.module.scss'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)
const pad = (n: number) => String(n).padStart(2, '0')

function clockNow(): string {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * A time (HH:MM) picked by taps: the hour, then the minutes in fives, a
 * minute either way for the rest, and "Now". No text field, so nothing
 * takes focus: on a phone no keyboard comes up and the page stays put.
 */
export function TimePicker({
  value,
  onChange,
  now = clockNow,
}: {
  /** HH:MM; empty: starts from now. */
  value: string
  onChange: (time: string) => void
  now?: () => string
}) {
  const t = useCoreT()
  const shown = value || now()
  const [h, m] = shown.split(':').map(Number)
  const set = (hour: number, minute: number) => onChange(`${pad(hour)}:${pad(minute)}`)
  const step = (by: number) => {
    const total = (h * 60 + m + by + 1440) % 1440
    set(Math.floor(total / 60), total % 60)
  }

  return (
    <div className={s.picker}>
      <div className={s.display}>
        <button type="button" className={s.step} onClick={() => step(-1)} aria-label={t.time.minusMinute}>
          <Minus size={18} aria-hidden />
        </button>
        <span className={s.value} aria-live="polite">
          {shown}
        </span>
        <button type="button" className={s.step} onClick={() => step(1)} aria-label={t.time.plusMinute}>
          <Plus size={18} aria-hidden />
        </button>
        <button type="button" className={s.now} onClick={() => onChange(now())}>
          {t.time.now}
        </button>
      </div>

      <div className={s.label} aria-hidden>
        {t.time.hours}
      </div>
      <div className={clsx(s.grid, s.hours)} role="group" aria-label={t.time.hours}>
        {HOURS.map((hour) => (
          <button
            key={hour}
            type="button"
            className={clsx(s.cell, hour === h && s.on)}
            aria-pressed={hour === h}
            onClick={() => set(hour, m)}
          >
            {pad(hour)}
          </button>
        ))}
      </div>

      <div className={s.label} aria-hidden>
        {t.time.minutes}
      </div>
      <div className={clsx(s.grid, s.minutes)} role="group" aria-label={t.time.minutes}>
        {MINUTES.map((minute) => (
          <button
            key={minute}
            type="button"
            className={clsx(s.cell, minute === m && s.on)}
            aria-pressed={minute === m}
            onClick={() => set(h, minute)}
          >
            {pad(minute)}
          </button>
        ))}
      </div>
    </div>
  )
}
