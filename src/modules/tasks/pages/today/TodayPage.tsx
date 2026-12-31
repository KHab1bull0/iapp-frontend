import clsx from 'clsx'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleCheckBig, Plus, RefreshCw } from 'lucide-react'
import { EmptyState } from '@/core/components/ui/EmptyState'
import { ProgressRing } from '@/core/components/ui/Progress'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { useToday } from '@/core/hooks/useToday'
import { useQuickAdd } from '@/core/quickAdd/context'
import { fetchOverallStats, fetchToday, tasksKeys, type Task } from '@/modules/tasks/api/tasks'
import { fetchGroups } from '@/modules/tasks/api/groups'
import { Heatmap } from '@/modules/tasks/components/stats/Heatmap'
import { useIsMobile } from '@/core/hooks/useMediaQuery'
import { TaskRow } from '@/modules/tasks/components/TaskRow'
import {
  GroupsSectionSkeleton,
  HeatmapSkeleton,
  LoadingLabel,
  TopBarSkeleton,
} from '@/modules/tasks/components/skeletons'
import { byTime } from '@/modules/tasks/lib/repeat'
import { clusterByGroup } from '@/modules/tasks/lib/byGroup'
import { PastSection } from '@/modules/tasks/components/PastSection'
import { TodayViewMenu } from '@/modules/tasks/components/TodayViewMenu'
import { useTodayView } from '@/modules/tasks/useTodayView'
import { TimelineView } from './views/TimelineView'
import { PrayersView } from './views/PrayersView'
import { RingsView } from './views/RingsView'
import { HabitsView } from './views/HabitsView'
import { GroupsView } from './views/GroupsView'
import { WeekView } from './views/WeekView'
import { BoardView } from './views/BoardView'
import type { TodayView } from '@/modules/tasks/api/taskSettings'
import type { TodayViewProps } from './views/types'
import { useTaskEditor } from '@/modules/tasks/useTaskEditor'
import { useCompleteTask } from '@/modules/tasks/useCompleteTask'
import { AmountSheet } from '@/modules/tasks/components/AmountSheet'
import { amountLabel, lineLabel } from '@/modules/tasks/lib/amount'
import { useTasksT } from '@/modules/tasks/i18n'
import { PrayerCard } from '@/modules/tasks/prayers/PrayerCard'
import s from '../TasksPages.module.scss'
import { SKELETONS, skeletonClass } from '@/core/lib/skeletons'

/** The desktop rail's activity card while it loads (CSS hides the rail card on phones). */
function RailSkeleton() {
  const m = useTasksT()
  return (
    <section className={skeletonClass(s.railCard)} aria-label={m.stats.activity} aria-busy="true">
      <LoadingLabel />
      {SKELETONS && (
        <>
          <div className={s.railHead}>
            <Skeleton height="var(--lh-title)" width={80} />
          </div>
          <HeatmapSkeleton />
        </>
      )}
    </section>
  )
}

/**
 * Tasks → Today: how far through the day you are, what's due today (habits
 * among the rest, told apart by their chip) and what's done. Days that
 * passed fold away at the end, without red. The tick is the one action: a
 * task is either done or not, never put off. "+" adds.
 */
export function TodayPage() {
  const today = useToday()
  const m = useTasksT()
  const quickAdd = useQuickAdd()
  const editor = useTaskEditor()
  const { complete, undo, setAmount, pending } = useCompleteTask(today)
  // A measured task's tick asks how much first; a done one's opens with the day's amount.
  type Measured = Task & { unit: string }
  const [measuring, setMeasuring] = useState<{ task: Measured; completionId?: string; amount?: number | null } | null>(
    null,
  )
  const tick = (task: Task) => (task.unit ? setMeasuring({ task: task as Measured }) : complete(task))
  const untick = (d: { completionId: string; task: Task; amount?: number | null }) =>
    d.task.unit
      ? setMeasuring({ task: d.task as Measured, completionId: d.completionId, amount: d.amount })
      : undo(d.completionId)
  // Beside a measured task: its line while open, the day's amount against it once done.
  const openMeasure = (task: Task) => (task.unit ? lineLabel(task.target, task.unit) : null)
  const doneMeasure = (d: { task: Task; amount?: number | null; target?: number | null }) =>
    d.task.unit ? amountLabel(d.amount, d.target, d.task.unit) : null

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: tasksKeys.today(today),
    queryFn: () => fetchToday(today),
  })
  // The side rail's activity, desktop only (shared with the Statistics page).
  const isMobile = useIsMobile()
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: tasksKeys.overallStats(today),
    queryFn: () => fetchOverallStats(today),
    enabled: !isMobile,
  })
  const { data: groups = [] } = useQuery({ queryKey: tasksKeys.groups, queryFn: fetchGroups })

  const allDue = data?.today ?? []
  const allDone = data?.doneToday ?? []
  const all = allDue.length + allDone.length

  // How the day is drawn: kept on the account, picked here (the view
  // button) or in Tasks → Settings.
  const [view, pickView] = useTodayView()
  const self = (t: Task) => t
  // Days that passed stay passed: folded away at the end, without red.
  const past = clusterByGroup(data?.overdue ?? [], groups, self)

  // Build a groupId → colour lookup so each row can carry its accent stripe.
  const groupColorMap = new Map(groups.map((g) => [g.id, g.color]))
  const groupColor = (task: Task) => (task.groupId ? (groupColorMap.get(task.groupId) ?? null) : null)

  const viewProps: TodayViewProps = {
    today,
    due: byTime(allDue),
    done: allDone,
    groups,
    groupColor,
    busy: (key) => pending.has(key),
    tick,
    untick,
    openMeasure,
    doneMeasure,
    onOpen: editor.openDetail,
    onEdit: editor.openEdit,
  }

  // A past task with its day shown plainly, so it reads as "from earlier".
  const pastRow = (t: Task) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      showDue
      busy={pending.has(t.id)}
      groupColor={groupColor(t)}
      measure={openMeasure(t)}
      onToggle={tick}
      onOpen={editor.openDetail}
      onEdit={editor.openEdit}
    />
  )

  return (
    <div className={s.page}>
      {isError ? (
        <EmptyState
          title={m.loadFailed}
          action={{ label: m.retry, icon: RefreshCw, onClick: () => void refetch() }}
        />
      ) : isLoading ? (
        // The page's own layout, in outline: the day's progress (and on wide
        // screens the activity rail), then today's tasks.
        <div className={s.layout} aria-busy="true">
          <LoadingLabel />
          {SKELETONS && (
          <>
          <aside className={s.rail}>
            <TopBarSkeleton />
          </aside>
          <div className={s.main}>
            <GroupsSectionSkeleton groups={[2, 3, 3]} />
          </div>
          </>
          )}
        </div>
      ) : (
        <div className={clsx(s.layout, s.todayStripes)}>
          <aside className={s.rail}>
          {/* How far through the day in a chip on the left, the view button on the right. */}
          <div className={s.topBar}>
            {all > 0 && (
              <span className={s.draftChip}>
                <ProgressRing
                  value={allDone.length}
                  max={all}
                  label={m.progressTitle(allDone.length, all)}
                  size={16}
                  stroke={3}
                />
                {allDone.length === all ? m.progressAllDone : m.progressTitle(allDone.length, all)}
              </span>
            )}
            <TodayViewMenu value={view} onPick={pickView} />
          </div>
          {statsLoading && <RailSkeleton />}
          {stats && stats.total > 0 && (
            <section className={s.railCard} aria-label={m.stats.activity}>
              <div className={s.railHead}>
                <h2 className={s.railTitle}>{m.stats.activity}</h2>
              </div>
              <Heatmap days={stats.daily.slice(-56)} />
            </section>
          )}
          </aside>

          <div className={s.main}>
          {/* Between prayers marks them in its own stretches. */}
          {view !== 'prayers' && <PrayerCard today={today} />}

          {all > 0 && <ViewBody view={view} {...viewProps} />}

          {allDue.length === 0 && (
            <EmptyState
              icon={CircleCheckBig}
              title={allDone.length > 0 ? m.home.allDone : m.nothingToday}
              description={allDone.length > 0 ? m.home.allDoneSub : m.nothingTodaySub}
              action={{ label: m.home.addTask, icon: Plus, onClick: () => quickAdd.open('tasks.task') }}
            />
          )}

          {/* Earlier days, at the very end and folded away. */}
          <PastSection count={past.length}>{past.map(pastRow)}</PastSection>
          </div>
        </div>
      )}

      {/* Keyed by what it opened for, so each opening starts from its own amount. */}
      <AmountSheet
        key={measuring ? (measuring.completionId ?? measuring.task.id) : 'closed'}
        task={measuring?.task ?? null}
        amount={measuring?.amount}
        onSave={(n) => {
          if (!measuring) return
          if (measuring.completionId) setAmount(measuring.task, n)
          else complete(measuring.task, n)
        }}
        onNotDone={measuring?.completionId ? () => undo(measuring.completionId!) : undefined}
        onClose={() => setMeasuring(null)}
      />
      {editor.dialog}
    </div>
  )
}

/** Today in the view picked (on the account): all six draw from the same day and actions. */
function ViewBody({ view, ...p }: TodayViewProps & { view: TodayView }) {
  switch (view) {
    case 'timeline':
      return <TimelineView {...p} />
    case 'prayers':
      return <PrayersView {...p} />
    case 'rings':
      return <RingsView {...p} />
    case 'habits':
      return <HabitsView {...p} />
    case 'groups':
      return <GroupsView {...p} />
    case 'week':
      return <WeekView {...p} />
    case 'board':
      return <BoardView {...p} />
  }
}
