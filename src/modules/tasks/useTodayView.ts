import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/core/components/ui/toast'
import {
  TODAY_VIEWS,
  fetchTaskSettings,
  taskSettingsKey,
  updateTaskSettings,
  type TaskSettings,
  type TodayView,
} from '@/modules/tasks/api/taskSettings'
import { useTasksT } from '@/modules/tasks/i18n'

/** This device's copy of the account's choice: Today opens in it at once, without a jump. */
const CACHE = 'iapp-tasks-today-view-account'

/** A view since dropped (cards, list…) reads as the default. */
const known = (v: unknown): TodayView => (TODAY_VIEWS.includes(v as TodayView) ? (v as TodayView) : 'timeline')

function cached(): TodayView {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE) ?? 'null') as unknown
    if (TODAY_VIEWS.includes(v as TodayView)) return v as TodayView
  } catch {
    // Unreadable: the default.
  }
  return 'timeline'
}

function remember(view: TodayView) {
  try {
    localStorage.setItem(CACHE, JSON.stringify(view))
  } catch {
    // Private mode: the account still has it.
  }
}

/** Today's view, kept on the account; the change shows at once and is saved behind it. */
export function useTodayView(): [TodayView, (view: TodayView) => void] {
  const qc = useQueryClient()
  const t = useTasksT()
  const { data } = useQuery({
    queryKey: taskSettingsKey,
    queryFn: async () => {
      const s = { todayView: known((await fetchTaskSettings()).todayView) }
      remember(s.todayView)
      return s
    },
    initialData: () => ({ todayView: cached() }),
    // Seeded from this device: still asked of the account straight away.
    initialDataUpdatedAt: 0,
  })
  const save = useMutation({
    mutationFn: (todayView: TodayView) => updateTaskSettings({ todayView }),
    onMutate: async (todayView) => {
      // A load on its way would put the old choice back over this one.
      await qc.cancelQueries({ queryKey: taskSettingsKey })
      const before = qc.getQueryData<TaskSettings>(taskSettingsKey)
      qc.setQueryData<TaskSettings>(taskSettingsKey, { todayView })
      remember(todayView)
      return { before }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) {
        qc.setQueryData(taskSettingsKey, ctx.before)
        remember(ctx.before.todayView)
      }
      toast(t.todayViews.saveFailed, 'error')
    },
  })
  return [data.todayView, (view) => save.mutate(view)]
}
