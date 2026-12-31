import { useState } from 'react'
import type React from 'react'
import clsx from 'clsx'
import { Check, ChevronDown, Repeat } from 'lucide-react'
import type { Task } from '@/modules/tasks/api/tasks'
import { describeRepeat, dueLabel } from '@/modules/tasks/lib/repeat'
import { useTasksT } from '@/modules/tasks/i18n'
import { TaskUnfold } from './TaskSheet'
import s from './TaskRow.module.scss'

interface Props {
  task: Task
  today: string
  /** Ticked: done today (Today page) or finished (a completed one-off). */
  done?: boolean
  /** Omit where tasks can't be ticked (All tasks): no check is shown. */
  onToggle?: (task: Task) => void
  /**
   * While a request about it is on its way (ticking, unticking): its
   * buttons wait, so a second tap can't send it twice.
   */
  busy?: boolean
  onOpen: (task: Task) => void
  /**
   * Its editor. Given, a tap unfolds the card (note, record, calendar, Edit /
   * Details) instead of opening the task's page; Home leaves it out.
   */
  onEdit?: (task: Task) => void
  /** Show "Tomorrow", a weekday… (All tasks); Today's own sections say it already. */
  showDue?: boolean
  /** The group's brand colour: drawn as a 3 px left accent stripe. */
  groupColor?: string | null
  /** A measured task: "7 / 5 varaq" once done, its red line before. */
  measure?: string | null
}

/** Longest name a row shows; the rest is cut with "…". */
const MAX_TITLE = 20

export function TaskRow({
  task,
  today,
  done = false,
  onToggle,
  busy = false,
  onOpen,
  onEdit,
  showDue = false,
  groupColor,
  measure,
}: Props) {
  const t = useTasksT()
  const [open, setOpen] = useState(false)
  const unfolds = !!onEdit
  const repeat = describeRepeat(task, t)
  // No red "N days late": a day already passed simply isn't mentioned.
  const due = showDue ? dueLabel(task.dueDate, today, t) : ''
  // The list shows a short name; the task's own page and the editor show it whole.
  const chars = Array.from(task.title)
  const short = chars.length > MAX_TITLE ? `${chars.slice(0, MAX_TITLE).join('')}…` : task.title

  const meta = task.dueTime || repeat || due || measure

  return (
    <div
      className={s.wrap}
      style={groupColor ? ({ '--accent': groupColor } as React.CSSProperties) : undefined}
    >
      {/* The tick is the one way to mark it done: no swipe. */}
      <div className={clsx(s.row, done && s.done, busy && s.busy)}>
        <button
          className={s.body}
          aria-expanded={unfolds ? open : undefined}
          onClick={() => (unfolds ? setOpen((v) => !v) : onOpen(task))}
        >
          <span className={s.text}>
          <span className={s.titleLine}>
            <span className={s.title}>
              {short}
              {short !== task.title && <span className="sr-only"> ({task.title})</span>}
            </span>
            {/* Habits sit among the other tasks, told apart by this chip beside the name. */}
            {task.isHabit && <span className={s.habitChip}>{t.habit.label}</span>}
            {task.status === 'in_progress' && !done && <span className={s.statusChip}>{t.status.in_progress}</span>}
          </span>
          {meta && (
            <span className={s.meta}>
              {measure && <span className={s.measure}>{measure}</span>}
              {task.dueTime && <span className={s.time}>{task.dueTime}</span>}
              {due && <span>{due}</span>}
              {repeat && (
                <span className={s.repeat}>
                  <Repeat size={12} aria-hidden /> {repeat}
                </span>
              )}
            </span>
          )}
          </span>
          {unfolds && <ChevronDown size={16} className={clsx(s.fold, open && s.foldOpen)} aria-hidden />}
        </button>


        {/* The tick at the right end, under the right thumb. */}
        {onToggle && (
          <button
            className={clsx(s.check, done && s.checked)}
            onClick={() => onToggle(task)}
            disabled={busy}
            aria-busy={busy || undefined}
            aria-label={done ? t.undoLabel(task.title) : t.completeLabel(task.title)}
          >
            <Check size={16} strokeWidth={3} className={s.tick} />
          </button>
        )}
      </div>
      {open && onEdit && (
        <TaskUnfold task={task} today={today} onOpen={onOpen} onEdit={onEdit} className={s.unfold} />
      )}
    </div>
  )
}
