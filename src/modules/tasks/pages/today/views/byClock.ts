import type { Task } from '@/modules/tasks/api/tasks'
import type { DoneItem } from './types'

export type ClockEntry = { kind: 'open'; task: Task } | { kind: 'done'; item: DoneItem }

const at = (e: ClockEntry) => (e.kind === 'open' ? e.task.dueTime : e.item.task.dueTime) ?? '99:99'

/** Open and done together, by the clock; untimed ones last. */
export function byClock(open: Task[], done: DoneItem[]): ClockEntry[] {
  return [
    ...open.map((task): ClockEntry => ({ kind: 'open', task })),
    ...done.map((item): ClockEntry => ({ kind: 'done', item })),
  ].sort((a, b) => at(a).localeCompare(at(b)))
}
