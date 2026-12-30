import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import clsx from 'clsx'
import { TaskRow } from '@/modules/tasks/components/TaskRow'
import { useTasksT } from '@/modules/tasks/i18n'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

/**
 * One thing at a time: the first task still to do, big, with Done; "Pick
 * another" brings up the next instead (nothing is put off: a task is done
 * or not). The others queue below; the done ones unfold on a tap.
 */
export function FocusView(p: TodayViewProps) {
  const t = useTasksT().todayViews.focus
  const [skip, setSkip] = useState(0)
  const [showDone, setShowDone] = useState(false)
  const next = p.due.length ? p.due[skip % p.due.length] : null
  const queue = p.due.filter((x) => x !== next)
  const measure = next ? p.openMeasure(next) : null

  return (
    <div className={s.stack}>
      {next && (
        <section className={s.hero} aria-label={t.next}>
          <div className={s.heroMeta}>
            <span className={s.heroKicker}>{t.next}</span>
            {next.isHabit && <span className={s.chip}>{t.habit}</span>}
            <span className={s.heroWhen}>{next.dueTime ?? t.allDay}</span>
          </div>
          <h2 className={s.heroTitle}>{next.title}</h2>
          {(measure || next.note) && <p className={s.heroNote}>{measure ?? next.note}</p>}
          <button
            type="button"
            className={s.heroDone}
            disabled={p.busy(next.id)}
            onClick={() => p.tick(next)}
          >
            <Check size={18} strokeWidth={3} aria-hidden /> {t.done}
          </button>
          <div className={s.heroActions}>
            {p.due.length > 1 && (
              <button type="button" className={s.ghost} onClick={() => setSkip((n) => n + 1)}>
                {t.other}
              </button>
            )}
            <button type="button" className={s.ghost} onClick={() => p.onOpen(next)}>
              {t.details}
            </button>
          </div>
        </section>
      )}

      {queue.length > 0 && (
        <section className={s.section} aria-label={t.queue}>
          <h2 className={s.label}>
            {t.queue} <span className={s.count}>{queue.length}</span>
          </h2>
          <div className={s.card}>
            {queue.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                today={p.today}
                busy={p.busy(task.id)}
                groupColor={p.groupColor(task)}
                measure={p.openMeasure(task)}
                onToggle={p.tick}
                onOpen={p.onOpen}
                onEdit={p.onEdit}
              />
            ))}
          </div>
        </section>
      )}

      {p.done.length > 0 && (
        <section className={s.section}>
          <button
            type="button"
            className={s.fold}
            aria-expanded={showDone}
            onClick={() => setShowDone((v) => !v)}
          >
            <span className={s.good}>{t.doneCount(p.done.length)}</span>
            <ChevronDown size={16} className={clsx(s.chev, showDone && s.chevOpen)} aria-hidden />
          </button>
          {showDone && (
            <div className={s.card}>
              {p.done.map((d) => (
                <TaskRow
                  key={d.completionId}
                  task={d.task}
                  today={p.today}
                  done
                  busy={p.busy(d.completionId)}
                  groupColor={p.groupColor(d.task)}
                  measure={p.doneMeasure(d)}
                  onToggle={() => p.untick(d)}
                  onOpen={p.onOpen}
                  onEdit={p.onEdit}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
