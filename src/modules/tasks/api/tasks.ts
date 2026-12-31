import api from '@/core/api/axios'

export type RepeatMode = 'none' | 'schedule' | 'after_done'
export type RepeatUnit = 'day' | 'week' | 'month'

/** The only values the server accepts, in the order the form lists them. */
export const REMIND_OPTIONS: readonly (number | null)[] = [0, 5, 15, 30, 60, null]
/** What a new task with a time gets (and what the server gives one left out). */
export const DEFAULT_REMIND = 15

/** A habit's standing on the day asked for (the `today` param). */
export interface HabitProgress {
  /** Every done completion (full + min): the "votes" for who you are becoming. */
  total: number
}

/** Where a task stands, Jira-like; done is its tick (a completion), not a status. */
export type TaskStatus = 'todo' | 'in_progress'

export interface Task {
  id: string
  title: string
  /** To do or in progress; absent (older data, fixtures): to do. */
  status?: TaskStatus
  note: string | null
  /** Next day it is due (YYYY-MM-DD); null for an undated task. */
  dueDate: string | null
  /** HH:MM */
  dueTime: string | null
  /** Minutes before dueTime to push a reminder (0 = at the time); null = none. Only used with a time. */
  remindBefore: number | null
  repeatMode: RepeatMode
  repeatUnit: RepeatUnit | null
  repeatEvery: number | null
  /** 0 = Sunday … 6 = Saturday; schedule + week only. */
  repeatWeekdays: number[] | null
  /** schedule + month only: the day of month it returns to (the due date may be clamped). */
  repeatMonthDay: number | null
  completedAt: string | null
  /** Set while it is in the draft: off Today and its reminders, not missed. */
  pausedAt?: string | null
  createdAt: string
  updatedAt: string
  isHabit: boolean
  /** "I am a reader": who doing it makes you. */
  identity: string | null
  /** When/where/after what: "after dinner, in the kitchen". */
  cue: string | null
  /** Habits only; null for every other task. */
  progress: HabitProgress | null
  /** One of the user's groups (Tasks → Settings); null = none. */
  groupId: string | null
  /** What it is measured in ("varaq", "km"…); null/absent: not measured. */
  unit?: string | null
  /** The red line: a day's reference amount, never a gate; null for none. */
  target?: number | null
}

export interface TaskInput {
  title: string
  status?: TaskStatus
  note?: string | null
  dueDate?: string | null
  dueTime?: string | null
  /** Left out on create, the server uses 15. */
  remindBefore?: number | null
  repeatMode: RepeatMode
  repeatUnit?: RepeatUnit | null
  repeatEvery?: number | null
  repeatWeekdays?: number[] | null
  isHabit?: boolean
  identity?: string | null
  cue?: string | null
  /** Left out on create, none. */
  groupId?: string | null
  unit?: string | null
  target?: number | null
}

export interface CompleteResult {
  task: Task
  completionId: string
}

export interface TodayTasks {
  overdue: Task[]
  today: Task[]
  /** A measured task's done entry carries the day's amount and the red line then. */
  doneToday: { completionId: string; task: Task; amount?: number | null; target?: number | null }[]
}

export interface TasksSummary {
  today: number
  overdue: number
  doneToday: number
}

export interface StatsTotals {
  total: number
  firstDoneOn: string | null
  lastDoneOn: string | null
}

/** One day: how many times it was done. */
export interface StatsDay {
  day: string
  count: number
  /** One task's stats only: the day's amount and its red line (null when none). */
  amount?: number | null
  target?: number | null
}

/** One task's stats. */
export interface TaskStats extends StatsTotals {
  daily: StatsDay[]
}

/** Every task together. */
export interface OverallTaskStats extends StatsTotals {
  daily: StatsDay[]
}

/**
 * Every key starts with 'tasks', so invalidating ['tasks'] after any change
 * refreshes the lists, Today and the home card together.
 */
export const tasksKeys = {
  all: ['tasks'] as const,
  today: (day: string) => ['tasks', 'today', day] as const,
  // A habit's progress is computed for a day, so the day is part of the key.
  list: (status: 'active' | 'done' | 'paused', day: string) => ['tasks', 'list', status, day] as const,
  /** Every day's copy of one task (to drop them all once it is deleted). */
  item: (id: string) => ['tasks', 'item', id] as const,
  one: (id: string, day: string) => ['tasks', 'item', id, day] as const,
  summary: (day: string) => ['tasks', 'summary', day] as const,
  stats: (id: string, day: string) => ['tasks', 'stats', id, day] as const,
  trend: (id: string, day: string) => ['tasks', 'trend', id, day] as const,
  units: ['tasks', 'units'] as const,
  overallStats: (day: string) => ['tasks', 'stats', 'all', day] as const,
  /** Habits' week for Today's grid: refreshed with every tick, as it sits under 'tasks'. */
  habitsWeek: (day: string) => ['tasks', 'habits-week', day] as const,
  /** Under 'tasks' too: deleting a group ungroups its tasks, so both refresh. */
  groups: ['tasks', 'groups'] as const,
}

/** A habit's day in the week's grid. */
export type WeekCell = 'done' | 'missed' | 'today' | 'none' | 'future'

export interface HabitsWeek {
  /** Monday. */
  weekStart: string
  habits: { id: string; title: string; groupId: string | null; dueTime: string | null; days: WeekCell[]; done: number }[]
}

/** Every active habit's week, Monday to Sunday. */
export async function fetchHabitsWeek(today: string): Promise<HabitsWeek> {
  const { data } = await api.get<HabitsWeek>('/tasks/habits/week', { params: { today } })
  return data
}

export async function fetchToday(today: string): Promise<TodayTasks> {
  const { data } = await api.get<TodayTasks>('/tasks/today', { params: { today } })
  return data
}

export async function fetchTasks(status: 'active' | 'done' | 'paused', today: string): Promise<Task[]> {
  const { data } = await api.get<Task[]>('/tasks/items', { params: { status, today } })
  return data
}

/** Into the draft: off Today and its reminders; its days aren't missed. */
export async function pauseTask(id: string, today: string): Promise<Task> {
  const { data } = await api.post<Task>(`/tasks/items/${id}/pause`, undefined, { params: { today } })
  return data
}

/** Out of the draft: back on its days from today (a passed date moves on). */
export async function resumeTask(id: string, today: string): Promise<Task> {
  const { data } = await api.post<Task>(`/tasks/items/${id}/resume`, undefined, { params: { today } })
  return data
}

export async function fetchTask(id: string, today: string): Promise<Task> {
  const { data } = await api.get<Task>(`/tasks/items/${id}`, { params: { today } })
  return data
}

export async function createTask(input: TaskInput): Promise<Task> {
  const { data } = await api.post<Task>('/tasks/items', input)
  return data
}

export async function updateTask(id: string, input: Partial<TaskInput>): Promise<Task> {
  const { data } = await api.patch<Task>(`/tasks/items/${id}`, input)
  return data
}

export async function deleteTask(id: string): Promise<void> {
  await api.delete(`/tasks/items/${id}`)
}

/**
 * `expectedDueDate` is the due date on screen; the server refuses (409) if the
 * task has moved on since, so a repeat tap can't skip an occurrence.
 * `doneOn` is the day it was really done, for a missed day ticked off later
 * (its due date up to today); left out, today.
 */
export async function completeTask(
  id: string,
  today: string,
  expectedDueDate: string | null,
  { doneOn, amount }: { doneOn?: string; amount?: number } = {},
): Promise<CompleteResult> {
  const { data } = await api.post<CompleteResult>(`/tasks/items/${id}/complete`, {
    today,
    expectedDueDate,
    ...(doneOn && { doneOn }),
    ...(amount !== undefined && { amount }),
  })
  return data
}

/** The task's calendar: `day` (up to today) done; with an amount, the day's amount (replacing one there). */
export async function markDay(id: string, day: string, today: string, amount?: number): Promise<Task> {
  const { data } = await api.post<Task>(`/tasks/items/${id}/days/${day}`, amount === undefined ? null : { amount }, {
    params: { today },
  })
  return data
}

/** The units the user's tasks are measured in, for the form's suggestions. */
export async function fetchUnits(): Promise<string[]> {
  const { data } = await api.get<string[]>('/tasks/units')
  return data
}

/** The task's calendar: `day` not done. */
export async function unmarkDay(id: string, day: string, today: string): Promise<Task> {
  const { data } = await api.delete<Task>(`/tasks/items/${id}/days/${day}`, { params: { today } })
  return data
}

export async function undoCompletion(completionId: string): Promise<Task> {
  const { data } = await api.post<Task>(`/tasks/completions/${completionId}/undo`)
  return data
}

export async function fetchTasksSummary(today: string): Promise<TasksSummary> {
  const { data } = await api.get<TasksSummary>('/tasks/summary', { params: { today } })
  return data
}

/**
 * Days of daily history the stats screens ask for: a year (52 weeks). The
 * heatmap shows the newest weeks that fit and scrolls back to the rest.
 */
export const STATS_DAYS = 364

export async function fetchTaskStats(id: string, today: string, days = STATS_DAYS): Promise<TaskStats> {
  const { data } = await api.get<TaskStats>(`/tasks/items/${id}/stats`, { params: { today, days } })
  return data
}

/** A day of a task's running score: +1 a day done, -1 a day due and missed. */
export interface TrendPoint {
  day: string
  value: number
}

/** The last year of a task's score, from the day it was added. */
export async function fetchTaskTrend(id: string, today: string): Promise<{ points: TrendPoint[] }> {
  const { data } = await api.get<{ points: TrendPoint[] }>(`/tasks/items/${id}/trend`, { params: { today } })
  return data
}

export async function fetchOverallStats(today: string, days = STATS_DAYS): Promise<OverallTaskStats> {
  const { data } = await api.get<OverallTaskStats>('/tasks/stats', { params: { today, days } })
  return data
}
