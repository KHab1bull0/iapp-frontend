import { Select } from '@/core/components/ui/Select'
import type { Task, TaskStatus } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import { useSetStatus } from '@/modules/tasks/useSetStatus'

/**
 * To do or in progress, for one task, in its unfolded card: saved as soon
 * as it is picked (the app's list on a computer, the phone's own picker).
 */
export function TaskStatusControl({ task }: { task: Task }) {
  const t = useTasksT().status
  const set = useSetStatus()
  const value: TaskStatus = set.isPending && set.variables ? set.variables.status : (task.status ?? 'todo')
  return (
    <Select
      value={value}
      onChange={(status) => set.mutate({ id: task.id, status })}
      label={t.label}
      disabled={set.isPending}
      options={[
        { value: 'todo', label: t.todo },
        { value: 'in_progress', label: t.in_progress },
      ]}
    />
  )
}
