import { useState, type FormEvent } from 'react'
import { Sheet } from '@/core/components/ui/Sheet'
import { formatDay } from '@/core/lib/format'
import type { PrayerName } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './Prayers.module.scss'

export interface PrayerTarget {
  day: string
  prayer: PrayerName
  /** The time it was prayed at; null: not marked yet. */
  time: string | null
}

/** The time a prayer was prayed at: changed and saved, or the mark taken back. */
export function PrayerTimeSheet({
  target,
  onSave,
  onUnmark,
  onClose,
}: {
  target: PrayerTarget | null
  onSave: (time: string) => void
  onUnmark: () => void
  onClose: () => void
}) {
  const t = useTasksT()
  return (
    <Sheet
      open={target !== null}
      onOpenChange={(open) => !open && onClose()}
      title={target ? t.prayers.names[target.prayer] : ''}
      description={target ? formatDay(target.day) : undefined}
    >
      {target && (
        // Keyed: each prayer opens with its own time.
        <TimeForm
          key={`${target.day}:${target.prayer}`}
          initial={target.time ?? ''}
          marked={target.time !== null}
          onSave={(time) => {
            onSave(time)
            onClose()
          }}
          onUnmark={() => {
            onUnmark()
            onClose()
          }}
        />
      )}
    </Sheet>
  )
}

function TimeForm({
  initial,
  marked,
  onSave,
  onUnmark,
}: {
  initial: string
  marked: boolean
  onSave: (time: string) => void
  onUnmark: () => void
}) {
  const t = useTasksT()
  const [time, setTime] = useState(initial)
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (valid) onSave(time)
  }
  return (
    <form className={s.form} onSubmit={submit}>
      <input
        className={s.timeInput}
        type="time"
        value={time}
        onChange={(e) => setTime(e.target.value.slice(0, 5))}
        aria-label={t.prayers.timeField}
        autoFocus
      />
      <div className={s.actions}>
        {marked && (
          <button type="button" className={s.secondary} onClick={onUnmark}>
            {t.prayers.unmark}
          </button>
        )}
        <button type="submit" className={s.primary} disabled={!valid}>
          {t.prayers.save}
        </button>
      </div>
    </form>
  )
}
