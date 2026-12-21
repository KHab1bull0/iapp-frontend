import { useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { Archive, ChevronDown } from 'lucide-react'
import { useTasksT } from '@/modules/tasks/i18n'
import s from '../pages/TasksPages.module.scss'

/**
 * Tasks in the draft, at the very end of All tasks and folded by default:
 * there when looked for, out of the way otherwise. Rows are dimmed; a tap
 * opens the task, where it can be made active again. Nothing when empty.
 */
export function DraftSection({
  count,
  plain = false,
  children,
}: {
  count: number
  /** The list view's lines bring their own look: no card around them. */
  plain?: boolean
  children: ReactNode
}) {
  const t = useTasksT()
  const [open, setOpen] = useState(false)
  if (count === 0) return null
  return (
    <section className={s.section}>
      <button type="button" className={s.foldHead} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <h2 className={clsx(s.sectionTitle, s.draftTitle)}>
          <Archive size={14} aria-hidden /> {t.draft.title}
        </h2>
        <span className={s.foldEnd}>
          <span className={s.count}>{count}</span>
          <ChevronDown size={18} className={clsx(s.foldIcon, open && s.open)} aria-hidden />
        </span>
      </button>
      {open && (plain ? <div className={s.draftList}>{children}</div> : <div className={clsx(s.list, s.draftList)}>{children}</div>)}
    </section>
  )
}
