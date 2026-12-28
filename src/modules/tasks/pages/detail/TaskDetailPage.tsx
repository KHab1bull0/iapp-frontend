import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Archive, ArchiveRestore, Pencil } from 'lucide-react'
import { toast } from '@/core/components/ui/toast'
import { useToday } from '@/core/hooks/useToday'
import { formatDate } from '@/core/lib/format'
import { fetchGroups } from '@/modules/tasks/api/groups'
import { fetchTask, pauseTask, resumeTask, tasksKeys } from '@/modules/tasks/api/tasks'
import { DoneDays, DoneDaysSkeleton } from '@/modules/tasks/components/DoneDays'
import { TaskStatsCard, TaskStatsSkeleton } from '@/modules/tasks/components/stats/TaskStatsCard'
import { LoadingLabel } from '@/modules/tasks/components/skeletons'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { describeRepeat, dueLabel } from '@/modules/tasks/lib/repeat'
import { useTaskEditor } from '@/modules/tasks/useTaskEditor'
import { useTasksT } from '@/modules/tasks/i18n'
import shell from '../form/TaskFormPage.module.scss'
import s from './TaskDetailPage.module.scss'

/**
 * One task in full: what it is (title, note, when, how it repeats, the habit's
 * who, the day it started), its record, and the calendar of the days it was
 * done, where a tap marks a day done or not
 * (its activity and days done). Editing is a step away, behind the
 * pencil; the editor itself holds only the form.
 */
export function TaskDetailPage() {
  const t = useTasksT()
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const today = useToday()

  // Back to wherever it was opened from (Today or All tasks).
  const close = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/tasks'))
  // Deleted from the desktop panel: this page has nothing left to show.
  const editor = useTaskEditor({ onDeleted: () => navigate('/tasks', { replace: true }) })

  const { data: task, isLoading, isError } = useQuery({
    queryKey: tasksKeys.one(id, today),
    queryFn: () => fetchTask(id, today),
  })

  const { data: groups } = useQuery({ queryKey: tasksKeys.groups, queryFn: fetchGroups })

  // Into the draft and back: off Today (and its reminders) without losing it.
  const qc = useQueryClient()
  const [moving, setMoving] = useState(false)
  async function toggleDraft() {
    if (!task || moving) return
    setMoving(true)
    const paused = Boolean(task.pausedAt)
    try {
      await (paused ? resumeTask : pauseTask)(task.id, today)
      await qc.invalidateQueries({ queryKey: tasksKeys.all })
      toast(paused ? t.draft.resumedToast : t.draft.pausedToast, 'success')
    } catch {
      toast(t.draft.failed, 'error')
    } finally {
      setMoving(false)
    }
  }
  const group = task?.groupId ? groups?.find((g) => g.id === task.groupId) : undefined

  const repeat = task ? describeRepeat(task, t) : ''
  const facts = task
    ? ([
        [t.form.date, dueLabel(task.dueDate, today, t)],
        [t.form.time, task.dueTime],
        // Only a timed task is reminded on its own; the rest come in the hourly push.
        [t.form.remind, task.dueTime ? t.form.remindLabel(task.remindBefore) : null],
        [t.form.repeat, repeat || t.form.modes.none.label],
        [t.group.label, group?.name ?? null],
        [t.habit.identity, task.isHabit ? task.identity : null],
        // When it was added: the day the habit (or task) started.
        [t.detail.started, task.createdAt ? formatDate(new Date(task.createdAt)) : null],
      ].filter(([, v]) => v) as [string, string][])
    : []

  return (
    <div className={shell.page}>
      <header className={shell.head}>
        <button className={shell.backBtn} onClick={close} aria-label={t.back}>
          <ArrowLeft size={20} />
        </button>
        <h1 className={shell.h1}>{t.detail.title}</h1>
        {task && (
          <button type="button" className={s.editBtn} onClick={() => editor.openEdit(task)}>
            <Pencil size={16} aria-hidden /> {t.detail.edit}
          </button>
        )}
      </header>
      <div className={s.body} aria-busy={isLoading || undefined}>
        {isLoading ? (
          <>
            <LoadingLabel />
            {/* As the page will be: the name, its facts row by row and the
                draft button; the record; the calendar. */}
            <section className={s.info}>
              <div className={s.about}>
                <Skeleton height="var(--lh-ui)" width="55%" />
              </div>
              <dl className={s.facts}>
                {['28%', '22%', '34%', '26%'].map((w) => (
                  <div key={w} className={s.fact}>
                    <Skeleton height="var(--lh-meta)" width={w} />
                    <Skeleton height="var(--lh-meta)" width="30%" />
                  </div>
                ))}
              </dl>
              <Skeleton height={40} width={170} radius="var(--radius-md)" />
            </section>
            <TaskStatsSkeleton />
            <DoneDaysSkeleton />
          </>
        ) : isError || !task ? (
          <div className={shell.state}>{t.notFound}</div>
        ) : (
          <>
            {/* First, what it is: the name and the note in plain text, then its
                details and the draft; then its record, then the calendar. */}
            <section className={s.info} aria-label={t.detail.details}>
              <div className={s.about}>
                <h2 className={s.name}>{task.title}</h2>
                {task.note && <p className={s.aboutNote}>{task.note}</p>}
              </div>
              {task.pausedAt && (
                <p className={s.draftNote}>
                  <Archive size={14} aria-hidden /> <strong>{t.draft.paused}</strong> · {t.draft.pausedHint}
                </p>
              )}
              <dl className={s.facts}>
                {facts.map(([k, v]) => (
                  <div key={k} className={s.fact}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {/* A done one-off has nothing left to park. */}
              {!task.completedAt && (
                <button
                  type="button"
                  className={s.draftBtn}
                  onClick={toggleDraft}
                  disabled={moving}
                  aria-busy={moving || undefined}
                >
                  {task.pausedAt ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />}
                  {task.pausedAt ? t.draft.resume : t.draft.pause}
                </button>
              )}
            </section>
            <TaskStatsCard taskId={task.id} task={task} />
            {/* Always open: tap a day to mark it done or not done. */}
            <DoneDays task={task} />
          </>
        )}
      </div>
      {editor.dialog}
    </div>
  )
}
