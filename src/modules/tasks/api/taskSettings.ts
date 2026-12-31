import api from '@/core/api/axios'

/** How Today is drawn, in the order Settings lists them. */
export const TODAY_VIEWS = ['timeline', 'prayers', 'rings', 'habits', 'groups', 'week', 'board'] as const
export type TodayView = (typeof TODAY_VIEWS)[number]

export interface TaskSettings {
  todayView: TodayView
}

/** Not under 'tasks': refreshing the tasks leaves the setting be. */
export const taskSettingsKey = ['taskSettings'] as const

export async function fetchTaskSettings(): Promise<TaskSettings> {
  const { data } = await api.get<TaskSettings>('/tasks/settings')
  return data
}

export async function updateTaskSettings(patch: TaskSettings): Promise<TaskSettings> {
  const { data } = await api.patch<TaskSettings>('/tasks/settings', patch)
  return data
}
