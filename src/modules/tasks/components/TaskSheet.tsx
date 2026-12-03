import type React from 'react'
import { Check } from 'lucide-react'
import clsx from 'clsx'
import type { Task } from '@/modules/tasks/api/tasks'
import { dueLabel } from '@/modules/tasks/lib/repeat'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './TaskSheet.module.scss'

type Accent = (task: Task) => string | null

/**
 * Every task as one line, like a list written on a sheet of paper: a dot (in
 * its group's colour), the title, and when it is due. A line opens the task.
 */
export function TaskSheet({
  label,
  tasks,
  today,
  accent,
  onOpen,
}: {
  label: string
  tasks: Task[]
  today: string
  accent: Accent
  onOpen: (task: Task) => void
}) {
  const t = useTasksT()
  return (
    <ul className={s.sheet} aria-label={label}>
      {tasks.map((task) => {
        const when = task.dueTime ?? dueLabel(task.dueDate, today, t)
        return (
          <li key={task.id} className={s.line}>
            <button type="button" className={s.lineBtn} onClick={() => onOpen(task)}>
              <span className={s.dot} style={dotStyle(accent(task))} aria-hidden />
              <span className={s.title}>{task.title}</span>
              {when && <span className={s.when}>{when}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Today as a checklist: each line a box to tick and the title. Done ones are
 * ticked and struck through; a tick does what the round tick does on a card.
 */
export function TaskChecklist({
  label,
  items,
  accent,
  busy,
  onOpen,
}: {
  label: string
  items: { key: string; task: Task; done: boolean; onToggle: () => void }[]
  accent: Accent
  busy: (key: string) => boolean
  onOpen: (task: Task) => void
}) {
  return (
    <ul className={s.sheet} aria-label={label}>
      {items.map(({ key, task, done, onToggle }) => (
        <li key={key} className={clsx(s.line, done && s.done)}>
          <span className={s.dot} style={dotStyle(accent(task))} aria-hidden />
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={task.title}
            className={clsx(s.box, done && s.boxOn)}
            disabled={busy(key)}
            aria-busy={busy(key) || undefined}
            onClick={onToggle}
          >
            {done && <Check size={13} strokeWidth={3} aria-hidden />}
          </button>
          <button type="button" className={s.lineBtn} onClick={() => onOpen(task)} tabIndex={-1}>
            <span className={s.title}>{task.title}</span>
            {task.dueTime && <span className={s.when}>{task.dueTime}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** A group's colour on the line's dot; the muted dot for none. */
function dotStyle(color: string | null): React.CSSProperties | undefined {
  return color ? { background: color } : undefined
}
