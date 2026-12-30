import type { Task, TodayTasks } from '@/modules/tasks/api/tasks'
import type { TaskGroup } from '@/modules/tasks/api/groups'

export type DoneItem = TodayTasks['doneToday'][number]

/** What every Today view draws from, and the page's own actions on a task. */
export interface TodayViewProps {
  today: string
  /** Open today, by the clock (timed ones first). */
  due: Task[]
  done: DoneItem[]
  /** The user's groups, oldest first. */
  groups: TaskGroup[]
  groupColor: (task: Task) => string | null
  /** A task id or a completion id with a request on its way. */
  busy: (key: string) => boolean
  tick: (task: Task) => void
  untick: (done: DoneItem) => void
  openMeasure: (task: Task) => string | null
  doneMeasure: (done: DoneItem) => string | null
  onOpen: (task: Task) => void
  onEdit: (task: Task) => void
}
