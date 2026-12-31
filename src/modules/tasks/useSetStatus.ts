import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/core/components/ui/toast'
import { tasksKeys, updateTask, type TaskStatus } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'

/** Sets a task to do or in progress, at once (an unfolded card, the board). */
export function useSetStatus() {
  const qc = useQueryClient()
  const t = useTasksT()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) => updateTask(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: tasksKeys.all }),
    onError: () => toast(t.status.failed, 'error'),
  })
}
