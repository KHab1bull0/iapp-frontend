import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Sheet } from '@/core/components/ui/Sheet'
import { toast } from '@/core/components/ui/toast'
import { deleteMood, saveMood, wellbeingKeys, type Mood } from '../api/wellbeing'
import { useWellbeingT } from '../i18n'
import s from './forms.module.scss'

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

/** How `day` went, at its end: a score 1–10 and a line. Saving again replaces it. */
export function MoodSheet({
  open,
  day,
  mood,
  onClose,
}: {
  open: boolean
  day: string
  mood?: Mood | null
  onClose: () => void
}) {
  const t = useWellbeingT()
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={t.moodForm.title}>
      {open && <MoodForm key={day} day={day} mood={mood ?? null} onClose={onClose} />}
    </Sheet>
  )
}

function MoodForm({ day, mood, onClose }: { day: string; mood: Mood | null; onClose: () => void }) {
  const t = useWellbeingT()
  const qc = useQueryClient()
  const [score, setScore] = useState<number | null>(mood?.score ?? null)
  const [note, setNote] = useState(mood?.note ?? '')
  const done = async () => {
    await qc.invalidateQueries({ queryKey: wellbeingKeys.all })
    onClose()
  }
  const save = useMutation({
    mutationFn: () => saveMood(day, score!, note.trim() || null),
    onSuccess: done,
    onError: () => toast(t.moodForm.failed, 'error'),
  })
  const remove = useMutation({
    mutationFn: () => deleteMood(day),
    onSuccess: done,
    onError: () => toast(t.moodForm.failed, 'error'),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (score !== null) save.mutate()
  }

  return (
    <form className={s.form} onSubmit={submit}>
      <div className={s.scores} role="group" aria-label={t.mood}>
        {SCORES.map((n) => (
          <button
            key={n}
            type="button"
            className={s.score}
            aria-pressed={score === n}
            aria-label={t.moodForm.score(n)}
            onClick={() => setScore(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <label className={s.field}>
        <span className={s.label}>{t.moodForm.note}</span>
        <input
          className={s.input}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          aria-label={t.moodForm.note}
        />
      </label>
      <div className={s.actions}>
        {mood && (
          <button type="button" className={s.danger} onClick={() => remove.mutate()} disabled={remove.isPending}>
            {t.moodForm.remove}
          </button>
        )}
        <button type="submit" className={s.primary} disabled={score === null || save.isPending}>
          {t.moodForm.save}
        </button>
      </div>
    </form>
  )
}
