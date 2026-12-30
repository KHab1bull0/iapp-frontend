import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { toast } from '@/core/components/ui/toast'
import { createTask, fetchTasks, tasksKeys, updateTask } from '@/modules/tasks/api/tasks'
import { TaskChecklist } from '@/modules/tasks/components/TaskSheet'
import { useTasksT } from '@/modules/tasks/i18n'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

/**
 * Dense: the day as one checklist, the tasks with no date under it (a tap
 * gives one today), and a line to add a task for today as fast as typing.
 */
export function CompactView(p: TodayViewProps) {
  const t = useTasksT().todayViews.compact
  const qc = useQueryClient()
  const [title, setTitle] = useState('')
  const refresh = () => qc.invalidateQueries({ queryKey: tasksKeys.all })
  // Same key as All tasks, so the two share one request.
  const { data: active = [] } = useQuery({
    queryKey: tasksKeys.list('active', p.today),
    queryFn: () => fetchTasks('active', p.today),
  })
  const undated = active.filter((x) => !x.dueDate && !x.pausedAt)

  const add = useMutation({
    mutationFn: (name: string) => createTask({ title: name, dueDate: p.today, repeatMode: 'none' }),
    onSuccess: () => {
      setTitle('')
      void refresh()
    },
    onError: () => toast(t.addFailed, 'error'),
  })
  const setToday = useMutation({
    mutationFn: (id: string) => updateTask(id, { dueDate: p.today }),
    onSuccess: () => void refresh(),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = title.trim()
    if (name) add.mutate(name)
  }

  const items = [
    ...p.due.map((task) => ({
      key: task.id,
      task,
      done: false,
      measure: p.openMeasure(task),
      onToggle: () => p.tick(task),
    })),
    ...p.done.map((d) => ({
      key: d.completionId,
      task: d.task,
      done: true,
      measure: p.doneMeasure(d),
      onToggle: () => p.untick(d),
    })),
  ]

  return (
    <div className={s.stack}>
      <form className={s.quickAdd} onSubmit={submit}>
        <input
          className={s.quickInput}
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.placeholder}
          aria-label={t.field}
        />
        <button type="submit" className={s.quickButton} aria-label={t.add} disabled={!title.trim() || add.isPending}>
          <Plus size={18} strokeWidth={2.5} aria-hidden />
        </button>
      </form>

      <section className={s.section}>
        <h2 className={s.label}>
          {t.today} <span className={s.count}>{t.left(p.due.length)}</span>
        </h2>
        <TaskChecklist
          label={t.today}
          items={items}
          today={p.today}
          accent={p.groupColor}
          busy={p.busy}
          onOpen={p.onOpen}
          onEdit={p.onEdit}
        />
      </section>

      {undated.length > 0 && (
        <section className={s.section} aria-label={t.undated}>
          <h2 className={s.label}>
            {t.undated} <span className={s.count}>{undated.length}</span>
          </h2>
          <ul className={s.card}>
            {undated.map((task) => (
              <li key={task.id} className={s.undatedRow}>
                <button type="button" className={s.undatedTitle} onClick={() => p.onOpen(task)}>
                  {task.title}
                </button>
                <button
                  type="button"
                  className={s.smallButton}
                  aria-label={t.setToday(task.title)}
                  disabled={setToday.isPending}
                  onClick={() => setToday.mutate(task.id)}
                >
                  {t.todayShort}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
