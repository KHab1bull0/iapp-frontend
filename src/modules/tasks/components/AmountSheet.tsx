import { useState, type FormEvent } from 'react'
import { Sheet } from '@/core/components/ui/Sheet'
import type { Task } from '@/modules/tasks/api/tasks'
import { lineLabel } from '@/modules/tasks/lib/amount'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './AmountSheet.module.scss'

/**
 * How much a measured task was done today: one number, the red line under
 * it as a reference (never a gate: under or over is just as fine). Opened
 * with the day's amount to change it; then "Not done" takes the day back.
 */
export function AmountSheet({
  task,
  amount,
  onSave,
  onNotDone,
  onClose,
}: {
  /** The task being measured; null: closed. */
  task: (Task & { unit: string }) | null
  /** The day's amount already kept, to change it. */
  amount?: number | null
  onSave: (amount: number) => void
  onNotDone?: () => void
  onClose: () => void
}) {
  const t = useTasksT()
  const [value, setValue] = useState(amount != null ? String(amount) : '')
  const n = parseFloat(value.replace(',', '.'))
  const valid = n > 0 && n <= 1_000_000
  const line = task ? lineLabel(task.target, task.unit) : null

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    onSave(Math.round(n * 100) / 100)
    onClose()
  }

  return (
    <Sheet
      open={task !== null}
      onOpenChange={(open) => !open && onClose()}
      title={task?.title ?? ''}
      description={line ? t.amount.line(line) : undefined}
    >
      {task && (
        <form className={s.form} onSubmit={submit}>
          <label className={s.field}>
            <input
              className={s.input}
              inputMode="decimal"
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ''))}
              aria-label={t.amount.field(task.unit)}
            />
            <span className={s.unit}>{task.unit}</span>
          </label>
          <div className={s.actions}>
            {onNotDone && (
              <button
                type="button"
                className={s.secondary}
                onClick={() => {
                  onNotDone()
                  onClose()
                }}
              >
                {t.amount.notDone}
              </button>
            )}
            <button type="submit" className={s.primary} disabled={!valid}>
              {t.amount.save}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
