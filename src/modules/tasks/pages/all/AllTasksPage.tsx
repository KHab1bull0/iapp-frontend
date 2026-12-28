import { useState } from 'react'
import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ListTodo, RefreshCw } from 'lucide-react'
import { EmptyState } from '@/core/components/ui/EmptyState'
import { useToday } from '@/core/hooks/useToday'
import { fetchTasks, tasksKeys, type Task } from '@/modules/tasks/api/tasks'
import { fetchGroups } from '@/modules/tasks/api/groups'
import { byGroup } from '@/modules/tasks/lib/byGroup'
import { ALL_COLLAPSED, loadCollapsed, saveCollapsed } from '@/modules/tasks/lib/collapsedGroups'
import { groupByDue, pastTasks } from '@/modules/tasks/lib/repeat'
import { PastSection } from '@/modules/tasks/components/PastSection'
import { DraftSection } from '@/modules/tasks/components/DraftSection'
import { TaskSheet } from '@/modules/tasks/components/TaskSheet'
import { ViewSwitch } from '@/modules/tasks/components/ViewSwitch'
import { ALL_VIEW, loadView, saveView, type TaskViewMode } from '@/modules/tasks/lib/viewMode'
import { TaskRow } from '@/modules/tasks/components/TaskRow'
import { LoadingLabel, SectionSkeleton, TopBarSkeleton } from '@/modules/tasks/components/skeletons'
import { useTaskEditor } from '@/modules/tasks/useTaskEditor'
import { useTasksT } from '@/modules/tasks/i18n'
import s from '../TasksPages.module.scss'

/**
 * Tasks → All tasks: every planned task, by the group it is put in (each
 * soonest due first, days passed included), to plan and edit. Every group
 * shows, the ones with no tasks yet at the very end; with no groups at all,
 * by when each is next due instead. Ticking happens on Today, once a task's day has come.
 */
export function AllTasksPage() {
  const today = useToday()
  const t = useTasksT()
  const editor = useTaskEditor()

  const { data: tasks = [], isLoading, isError, refetch } = useQuery({
    queryKey: tasksKeys.list('active', today),
    queryFn: () => fetchTasks('active', today),
  })

  // In the draft: counted at the top and folded at the end, never lost from view.
  const { data: paused = [] } = useQuery({
    queryKey: tasksKeys.list('paused', today),
    queryFn: () => fetchTasks('paused', today),
  })

  const { data: taskGroups = [] } = useQuery({ queryKey: tasksKeys.groups, queryFn: fetchGroups })

  // The server sends them soonest due first, so each group keeps that order:
  // a task whose day passed stays in its group, at the top, with its date.
  const byUserGroup = byGroup(tasks, taskGroups, t.group.none, { keepEmpty: true })
  // With no groups, the ones whose day passed fold away at the very end (no red overdue pile).
  const past = byUserGroup ? [] : pastTasks(tasks, today)
  // A group's tasks fall on different days, so each row says when; a due section already does.
  const groups = byUserGroup
    ? byUserGroup.map((g) => ({ ...g, showDue: true }))
    : groupByDue(tasks, today, t).map((g) => ({ ...g, showDue: g.key !== 'today' && g.key !== 'none' }))

  // Each section folds by its header, kept on this device (apart from Today's).
  const [collapsed, setCollapsed] = useState(() => loadCollapsed(ALL_COLLAPSED))
  const toggle = (key: string) => {
    const next = collapsed.includes(key) ? collapsed.filter((k) => k !== key) : [...collapsed, key]
    setCollapsed(next)
    saveCollapsed(next, ALL_COLLAPSED)
  }

  // Cards (groups, folds) or one plain list; kept on this device.
  const [view, setView] = useState<TaskViewMode>(() => loadView(ALL_VIEW))
  const pickView = (v: TaskViewMode) => {
    setView(v)
    saveView(ALL_VIEW, v)
  }

  // groupId → colour, for the left accent stripe on each row.
  const groupColorMap = new Map(taskGroups.map((g) => [g.id, g.color]))
  const groupColorOf = (groupId: string | null) => (groupId ? (groupColorMap.get(groupId) ?? null) : null)

  // A task as a card, with its day (the Not done and Draft folds).
  const card = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      today={today}
      showDue
      groupColor={groupColorOf(task.groupId)}
      onOpen={editor.openDetail}
      onEdit={editor.openEdit}
    />
  )

  return (
    <div className={s.page}>
      {/* How many are active and how many parked on the left; how to draw them on the right. */}
      {!isLoading && !isError && (
        <div className={s.topBar}>
          <span className={s.draftChip}>
            <ListTodo size={13} aria-hidden />
            {t.draft.summary(tasks.length, paused.length)}
          </span>
          <ViewSwitch value={view} onChange={pickView} />
        </div>
      )}
      {isError ? (
        <EmptyState title={t.loadFailed} action={{ label: t.retry, icon: RefreshCw, onClick: () => void refetch() }} />
      ) : isLoading ? (
        // Groups by when they're due, in outline; no ticks here, as on the real rows.
        <div className={s.skeletons} aria-busy="true">
          <LoadingLabel />
          <TopBarSkeleton />
          <SectionSkeleton rows={9} tick={false} fold />
          <SectionSkeleton rows={9} tick={false} index={1} fold />
        </div>
      ) : groups.length === 0 ? (
        <EmptyState icon={ListTodo} title={t.noTasks} description={t.noTasksSub} />
      ) : view === 'list' ? (
        // One sheet, group after group (each soonest first), no cards or folds.
        <TaskSheet
          label={t.view.allTasks}
          tasks={groups.flatMap((g) => g.tasks)}
          today={today}
          accent={(task) => groupColorOf(task.groupId)}
          onOpen={editor.openDetail}
          onEdit={editor.openEdit}
        />
      ) : (
        groups.map((g) => {
          const open = !collapsed.includes(g.key)
          return (
          <section key={g.key} className={s.section}>
            <button type="button" className={s.foldHead} aria-expanded={open} onClick={() => toggle(g.key)}>
              <h2 className={s.sectionTitle}>{g.label}</h2>
              <span className={s.foldEnd}>
                <span className={s.count}>{g.tasks.length}</span>
                <ChevronDown size={18} className={clsx(s.foldIcon, open && s.open)} aria-hidden />
              </span>
            </button>
            {open && (
            <div className={s.list}>
              {g.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  today={today}
                  showDue={g.showDue}
                  groupColor={groupColorOf(task.groupId)}
                  onOpen={editor.openDetail}
                  onEdit={editor.openEdit}
                />
              ))}
            </div>
            )}
          </section>
          )
        })
      )}
      {!isLoading && !isError && (
        <PastSection count={past.length} plain={view === 'list'}>
          {view === 'list' ? (
            <TaskSheet
              label={t.groups.past}
              tasks={past}
              today={today}
              accent={(task) => groupColorOf(task.groupId)}
              onOpen={editor.openDetail}
              onEdit={editor.openEdit}
            />
          ) : (
            past.map(card)
          )}
        </PastSection>
      )}
      {!isLoading && !isError && (
        <DraftSection count={paused.length} plain={view === 'list'}>
          {view === 'list' ? (
            <TaskSheet
              label={t.draft.title}
              tasks={paused}
              today={today}
              accent={(task) => groupColorOf(task.groupId)}
              onOpen={editor.openDetail}
              onEdit={editor.openEdit}
            />
          ) : (
            paused.map(card)
          )}
        </DraftSection>
      )}
      {editor.dialog}
    </div>
  )
}
