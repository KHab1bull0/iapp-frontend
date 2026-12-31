import { SegmentedControl } from '@/core/components/ui/SegmentedControl'
import type { Task, TaskStatus } from '@/modules/tasks/api/tasks'
import { useSetStatus } from '@/modules/tasks/useSetStatus'
import { useTasksT } from '@/modules/tasks/i18n'

/** To do · In progress, for one task: saved as soon as it is picked. */
export function TaskStatusControl({ task }: { task: Task }) {
  const t = useTasksT().status
  const set = useSetStatus()
  const value: TaskStatus = set.isPending && set.variables ? set.variables.status : (task.status ?? 'todo')
  return (
    <SegmentedControl
      value={value}
      onChange={(status) => set.mutate({ id: task.id, status })}
      label={t.label}
      size="sm"
      options={[
        { value: 'todo', label: t.todo },
        { value: 'in_progress', label: t.in_progress },
      ]}
    />
  )
}
