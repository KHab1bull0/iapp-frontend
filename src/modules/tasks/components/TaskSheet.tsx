import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type React from 'react'
import { Check, ChevronDown, ChevronRight, Pencil } from 'lucide-react'
import clsx from 'clsx'
import { fetchTaskStats, tasksKeys, type Task } from '@/modules/tasks/api/tasks'
import { useToday } from '@/core/hooks/useToday'
import { describeRepeat, dueLabel } from '@/modules/tasks/lib/repeat'
import { useTasksT } from '@/modules/tasks/i18n'
import { TaskStatusControl } from './TaskStatusControl'
import { DoneDays } from './DoneDays'
import { TaskStatsCard } from './stats/TaskStatsCard'
import s from './TaskSheet.module.scss'

type Accent = (task: Task) => string | null

export interface Actions {
  /** The task's own page. */
  onOpen: (task: Task) => void
  /** Its editor. */
  onEdit: (task: Task) => void
}

/** Which lines are unfolded: each on its own, a tap folds it back. */
function useUnfolded() {
  const [open, setOpen] = useState<string[]>([])
  const toggle = (id: string) => setOpen((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
  return { isOpen: (id: string) => open.includes(id), toggle }
}

/**
 * Every task as one line, like a list written on a sheet of paper: a dot (in
 * its group's colour) and the title. A tap unfolds the line:
 * its note, date, time and how it repeats, and the ways to edit or open it.
 */
export function TaskSheet({
  label,
  tasks,
  today,
  accent,
  onOpen,
  onEdit,
}: {
  label: string
  tasks: Task[]
  today: string
  accent: Accent
} & Actions) {
  const { isOpen, toggle } = useUnfolded()
  return (
    <ul className={s.sheet} aria-label={label}>
      {tasks.map((task) => {
        const open = isOpen(task.id)
        return (
          <li key={task.id} className={s.line}>
            <div className={s.row}>
              <button type="button" className={s.lineBtn} aria-expanded={open} onClick={() => toggle(task.id)}>
                <span className={s.dot} style={dotStyle(accent(task))} aria-hidden />
                <span className={s.title}>{task.title}</span>
                <Fold open={open} />
              </button>
            </div>
            {open && <TaskUnfold task={task} today={today} onOpen={onOpen} onEdit={onEdit} />}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Today as a checklist: each line a box to tick and the title. Done ones are
 * ticked and struck through; a tick does what the round tick does on a card.
 * The title unfolds the line, as on All tasks.
 */
export function TaskChecklist({
  label,
  items,
  today,
  accent,
  busy,
  onOpen,
  onEdit,
}: {
  label: string
  /** measure: a measured task's "7 / 5 varaq" (done) or its line (open). */
  items: { key: string; task: Task; done: boolean; measure?: string | null; onToggle: () => void }[]
  today: string
  accent: Accent
  busy: (key: string) => boolean
} & Actions) {
  const { isOpen, toggle } = useUnfolded()
  return (
    <ul className={s.sheet} aria-label={label}>
      {items.map(({ key, task, done, measure, onToggle }) => {
        const open = isOpen(key)
        return (
          <li key={key} className={clsx(s.line, done && s.done)}>
            <div className={s.row}>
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
              <button type="button" className={s.lineBtn} aria-expanded={open} onClick={() => toggle(key)}>
                <span className={s.title}>{task.title}</span>
                {measure && <span className={s.measure}>{measure}</span>}
                <Fold open={open} />
              </button>
            </div>
            {open && <TaskUnfold task={task} today={today} onOpen={onOpen} onEdit={onEdit} />}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * An unfolded task, a list line's or a card's: the note, then what matters
 * most from its page (its record and the calendar to mark days, at hand
 * without going there), then the facts, the days done among them. Edit /
 * Details sit at the top of the record, across from its kind chip. The
 * record loads only once it is unfolded.
 */
export function TaskUnfold({
  task,
  today,
  onOpen,
  onEdit,
  className,
}: { task: Task; today: string; className?: string } & Actions) {
  const t = useTasksT()
  // The record's numbers (the same request as the record above): the days done.
  const day = useToday()
  const { data: stats } = useQuery({
    queryKey: tasksKeys.stats(task.id, day),
    queryFn: () => fetchTaskStats(task.id, day),
  })
  const facts = (
    [
      [t.stats.activity, stats ? t.stats.daysCount(stats.total) : null],
      [t.form.date, task.dueDate ? dueLabel(task.dueDate, today, t) : null],
      [t.form.time, task.dueTime],
      // How it comes back: its schedule or interval, or that it's a one-off.
      [t.form.repeat, describeRepeat(task, t) || t.form.modes.none.label],
    ] as [string, string | null][]
  ).filter(([, v]) => v)
  return (
    <div className={clsx(s.more, className)} role="region" aria-label={task.title}>
      {task.note && <p className={s.note}>{task.note}</p>}
      <TaskStatsCard
        taskId={task.id}
        task={task}
        flat
        actions={
          <div className={s.actions}>
            <button type="button" className={s.action} onClick={() => onEdit(task)}>
              <Pencil size={14} aria-hidden /> {t.detail.edit}
            </button>
            <button type="button" className={s.action} onClick={() => onOpen(task)}>
              {t.view.details} <ChevronRight size={14} aria-hidden />
            </button>
          </div>
        }
      />
      <DoneDays task={task} flat />
      <dl className={s.facts}>
        {/* To do or in progress, changed right here; done is the tick. */}
        {!task.completedAt && (
          <div className={s.fact}>
            <dt>{t.status.label}</dt>
            <dd>
              <TaskStatusControl task={task} />
            </dd>
          </div>
        )}
        {facts.map(([k, v]) => (
          <div key={k} className={s.fact}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** On the right of a line: it unfolds (turned when open); the time is inside. */
function Fold({ open }: { open: boolean }) {
  return <ChevronDown size={16} className={clsx(s.fold, open && s.foldOpen)} aria-hidden />
}

/** A group's colour on the line's dot; the muted dot for none. */
function dotStyle(color: string | null): React.CSSProperties | undefined {
  return color ? { background: color } : undefined
}
