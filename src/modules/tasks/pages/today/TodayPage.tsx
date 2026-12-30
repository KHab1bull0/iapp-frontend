import clsx from 'clsx'
import { useState } from 'react'
import type React from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, CircleCheckBig, Plus, RefreshCw } from 'lucide-react'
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
import { byGroup, clusterByGroup } from '@/modules/tasks/lib/byGroup'
import { loadCollapsed, saveCollapsed } from '@/modules/tasks/lib/collapsedGroups'
import { PastSection } from '@/modules/tasks/components/PastSection'
import { TaskChecklist } from '@/modules/tasks/components/TaskSheet'
import { ViewSwitch } from '@/modules/tasks/components/ViewSwitch'
import { useTodayView } from '@/modules/tasks/useTodayView'
import { TimelineView } from './views/TimelineView'
import { FocusView } from './views/FocusView'
import { RingsView } from './views/RingsView'
import { CompactView } from './views/CompactView'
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

  // In each section a group's tasks sit together, told apart by colour only;
  // within a group, anything with a time goes first, by the clock.
  const self = (t: Task) => t
  const dueToday = clusterByGroup(byTime(allDue), groups, self)
  // Today's tasks by group, each part foldable; null when none is in a group.
  const parts = byGroup(byTime(allDue), groups, m.group.none)
  const [collapsed, setCollapsed] = useState(() => loadCollapsed())
  const toggle = (key: string) => {
    const next = collapsed.includes(key) ? collapsed.filter((k) => k !== key) : [...collapsed, key]
    setCollapsed(next)
    saveCollapsed(next)
  }
  const done = clusterByGroup(allDone, groups, (d) => d.task)

  // How the day is drawn: kept on the account (Tasks → Settings); cards and
  // list also switch right here.
  const [view, pickView] = useTodayView()
  const classic = view === 'cards' || view === 'list'
  // Days that passed stay passed: folded away at the end, without red.
  const past = clusterByGroup(data?.overdue ?? [], groups, self)

  // Build a groupId → colour lookup so each row can carry its accent stripe.
  const groupColorMap = new Map(groups.map((g) => [g.id, g.color]))
  const groupColor = (task: Task) => (task.groupId ? (groupColorMap.get(task.groupId) ?? null) : null)

  const viewProps: TodayViewProps = {
    today,
    due: byTime(allDue),
    done: allDone,
    groupColor,
    busy: (key) => pending.has(key),
    tick,
    untick,
    openMeasure,
    doneMeasure,
    onOpen: editor.openDetail,
    onEdit: editor.openEdit,
  }

  const row = (t: Task) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      busy={pending.has(t.id)}
      groupColor={groupColor(t)}
      measure={openMeasure(t)}
      onToggle={tick}
      onOpen={editor.openDetail}
      onEdit={editor.openEdit}
    />
  )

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

  const doneRow = (d: (typeof allDone)[number], key = d.completionId) => (
    <TaskRow
      key={key}
      task={d.task}
      today={today}
      done
      busy={pending.has(d.completionId)}
      groupColor={groupColor(d.task)}
      measure={doneMeasure(d)}
      onToggle={() => untick(d)}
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
          {all > 0 && (
            // As on All tasks: how far through the day in a chip on the left, the view on the right.
            <div className={s.topBar}>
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
              {classic && <ViewSwitch value={view} onChange={pickView} />}
            </div>
          )}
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
          <PrayerCard today={today} />

          {view === 'list' && all > 0 && (
            // To do, then done: each in group order, one box to tick per line.
            <>
              {dueToday.length > 0 && (
                <section className={s.section}>
                  <div className={s.sectionHead}>
                    <h2 className={s.sectionTitle}>{m.today}</h2>
                    <span className={s.count}>{dueToday.length}</span>
                  </div>
                  <TaskChecklist
                    label={m.today}
                    items={(parts ? parts.flatMap((p) => p.tasks) : dueToday).map((task) => ({
                      key: task.id,
                      task,
                      done: false,
                      measure: openMeasure(task),
                      onToggle: () => tick(task),
                    }))}
                    today={today}
                    accent={groupColor}
                    busy={(key) => pending.has(key)}
                    onOpen={editor.openDetail}
                    onEdit={editor.openEdit}
                  />
                </section>
              )}
              {done.length > 0 && (
                <section className={s.section}>
                  <div className={s.sectionHead}>
                    <h2 className={s.sectionTitle}>{m.done}</h2>
                    <span className={s.count}>{done.length}</span>
                  </div>
                  <TaskChecklist
                    label={m.done}
                    items={done.map((d) => ({
                      key: d.completionId,
                      task: d.task,
                      done: true,
                      measure: doneMeasure(d),
                      onToggle: () => untick(d),
                    }))}
                    today={today}
                    accent={groupColor}
                    busy={(key) => pending.has(key)}
                    onOpen={editor.openDetail}
                    onEdit={editor.openEdit}
                  />
                </section>
              )}
            </>
          )}

          {view === 'cards' && dueToday.length > 0 && (
            <section className={s.section}>
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle}>{m.today}</h2>
                <span className={s.count}>{dueToday.length}</span>
              </div>
              {/* With groups, each is its own card (like Done below); without, one plain card. */}
              {parts ? (
                <div className={s.groupCards}>
                  {parts.map((part) => {
                      const open = !collapsed.includes(part.key)
                      const color = part.key === 'none' ? null : groupColorMap.get(part.key)
                      return (
                        <div key={part.key} className={s.list}>
                          <button
                            type="button"
                            className={s.groupHead}
                            aria-expanded={open}
                            onClick={() => toggle(part.key)}
                            style={color ? ({ '--accent': color } as React.CSSProperties) : undefined}
                          >
                            <span className={s.groupName}>{part.label}</span>
                            <span className={s.groupCount}>{part.tasks.length}</span>
                            <ChevronDown size={16} className={clsx(s.groupChev, !open && s.groupChevClosed)} aria-hidden />
                          </button>
                          {open && part.tasks.map(row)}
                        </div>
                      )
                    })}
                </div>
              ) : (
                <div className={s.list}>{dueToday.map(row)}</div>
              )}
            </section>
          )}

          {!classic && (view === 'compact' || all > 0) && <OtherView view={view} {...viewProps} />}

          {dueToday.length === 0 && view !== 'compact' && (
            <EmptyState
              icon={CircleCheckBig}
              title={allDone.length > 0 ? m.home.allDone : m.nothingToday}
              description={allDone.length > 0 ? m.home.allDoneSub : m.nothingTodaySub}
              action={{ label: m.home.addTask, icon: Plus, onClick: () => quickAdd.open('tasks.task') }}
            />
          )}

          {view === 'cards' && done.length > 0 && (
            <section className={s.section}>
              <div className={s.sectionHead}>
                <h2 className={s.sectionTitle}>{m.done}</h2>
                <span className={s.count}>{done.length}</span>
              </div>
              <div className={s.list}>{done.map((d) => doneRow(d))}</div>
            </section>
          )}

          {/* Earlier days, at the very end and folded away. */}
          {/* In the list view a checklist too: the view is for every task on the page. */}
          <PastSection count={past.length} plain={view === 'list'}>
            {view === 'list' ? (
              <TaskChecklist
                label={m.groups.past}
                items={past.map((task) => ({
                  key: task.id,
                  task,
                  done: false,
                  measure: openMeasure(task),
                  onToggle: () => tick(task),
                }))}
                today={today}
                accent={groupColor}
                busy={(key) => pending.has(key)}
                onOpen={editor.openDetail}
                onEdit={editor.openEdit}
              />
            ) : (
              past.map(pastRow)
            )}
          </PastSection>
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

/** The views beyond cards and list, each drawn from the same day and actions. */
function OtherView({ view, ...p }: TodayViewProps & { view: 'timeline' | 'focus' | 'rings' | 'compact' }) {
  switch (view) {
    case 'timeline':
      return <TimelineView {...p} />
    case 'focus':
      return <FocusView {...p} />
    case 'rings':
      return <RingsView {...p} />
    case 'compact':
      return <CompactView {...p} />
  }
}
