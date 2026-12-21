import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Sheet } from '@/core/components/ui/Sheet'
import { toast } from '@/core/components/ui/toast'
import { deleteSleep, saveSleep, wellbeingKeys, type Sleep } from '../api/wellbeing'
import { addDays, clockOf } from '../lib/sleep'
import { useWellbeingT } from '../i18n'
import s from './forms.module.scss'

/**
 * A sleep of `day`: in bed, up, and (optional) how often and how long awake
 * between. Up is on the day; in bed is too, unless it is later than up —
 * then it was the evening before (a night). Opened on one to edit or delete it.
 */
export function SleepSheet({
  open,
  day,
  sleep,
  onClose,
}: {
  open: boolean
  day: string
  sleep?: Sleep | null
  onClose: () => void
}) {
  const t = useWellbeingT()
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={sleep ? t.sleep.edit : t.sleep.title}>
      {/* Remounted on each opening, so it starts from the sleep (or the defaults). */}
      {open && <SleepForm key={sleep?.id ?? 'new'} day={day} sleep={sleep ?? null} onClose={onClose} />}
    </Sheet>
  )
}

function SleepForm({ day, sleep, onClose }: { day: string; sleep: Sleep | null; onClose: () => void }) {
  const t = useWellbeingT().sleep
  const qc = useQueryClient()
  const [bed, setBed] = useState(sleep ? clockOf(sleep.start) : '23:00')
  const [up, setUp] = useState(sleep ? clockOf(sleep.end) : '07:00')
  const [wakings, setWakings] = useState(String(sleep?.wakings ?? 0))
  const [awake, setAwake] = useState(String(sleep?.awakeMinutes ?? 0))
  const done = async () => {
    await qc.invalidateQueries({ queryKey: wellbeingKeys.all })
    onClose()
  }

  const save = useMutation({
    mutationFn: () =>
      saveSleep(
        {
          // Later than up (or the same): the evening before.
          start: `${bed >= up ? addDays(day, -1) : day}T${bed}`,
          end: `${day}T${up}`,
          wakings: Number(wakings) || 0,
          awakeMinutes: Number(awake) || 0,
        },
        sleep?.id,
      ),
    onSuccess: done,
    onError: () => toast(t.failed, 'error'),
  })
  const remove = useMutation({
    mutationFn: () => deleteSleep(sleep!.id),
    onSuccess: done,
    onError: () => toast(t.failed, 'error'),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (bed && up) save.mutate()
  }

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4)
  return (
    <form className={s.form} onSubmit={submit}>
      <div className={s.row}>
        <label className={s.field}>
          <span className={s.label}>{t.bed}</span>
          <input type="time" className={s.input} value={bed} onChange={(e) => setBed(e.target.value)} aria-label={t.bed} required />
        </label>
        <label className={s.field}>
          <span className={s.label}>{t.up}</span>
          <input type="time" className={s.input} value={up} onChange={(e) => setUp(e.target.value)} aria-label={t.up} required />
        </label>
      </div>
      <div className={s.row}>
        <label className={s.field}>
          <span className={s.label}>{t.wakings}</span>
          <input className={s.input} inputMode="numeric" value={wakings} onChange={(e) => setWakings(digits(e.target.value))} aria-label={t.wakings} />
        </label>
        <label className={s.field}>
          <span className={s.label}>{t.awake}</span>
          <input className={s.input} inputMode="numeric" value={awake} onChange={(e) => setAwake(digits(e.target.value))} aria-label={t.awake} />
        </label>
      </div>
      <div className={s.actions}>
        {sleep && (
          <button type="button" className={s.danger} onClick={() => remove.mutate()} disabled={remove.isPending}>
            {t.remove}
          </button>
        )}
        <button type="submit" className={s.primary} disabled={save.isPending || !bed || !up}>
          {t.save}
        </button>
      </div>
    </form>
  )
}
