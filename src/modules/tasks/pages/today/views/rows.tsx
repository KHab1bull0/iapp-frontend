import { TaskRow } from '@/modules/tasks/components/TaskRow'
import type { Task } from '@/modules/tasks/api/tasks'
import type { DoneItem, TodayViewProps } from './types'

/** An open task of the day: its tick completes it. */
export function OpenRow({ task, p }: { task: Task; p: TodayViewProps }) {
  return (
    <TaskRow
      task={task}
      today={p.today}
      busy={p.busy(task.id)}
      groupColor={p.groupColor(task)}
      measure={p.openMeasure(task)}
      onToggle={p.tick}
      onOpen={p.onOpen}
      onEdit={p.onEdit}
    />
  )
}

/** A task done today: its tick takes it back (or, measured, changes the amount). */
export function DoneRow({ item, p }: { item: DoneItem; p: TodayViewProps }) {
  return (
    <TaskRow
      task={item.task}
      today={p.today}
      done
      busy={p.busy(item.completionId)}
      groupColor={p.groupColor(item.task)}
      measure={p.doneMeasure(item)}
      onToggle={() => p.untick(item)}
      onOpen={p.onOpen}
      onEdit={p.onEdit}
    />
  )
}
