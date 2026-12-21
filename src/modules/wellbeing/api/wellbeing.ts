import api from '@/core/api/axios'

/** One sleep, wall-clock times ("2026-12-22T07:00"); it counts for the day it ends on. */
export interface Sleep {
  id: string
  day: string
  start: string
  end: string
  wakings: number
  awakeMinutes: number
  /** Asleep: bed to up, less the minutes awake. */
  minutes: number
}

export interface Mood {
  score: number
  note: string | null
}

export interface Day {
  day: string
  sleeps: Sleep[]
  sleepMinutes: number
  mood: Mood | null
}

/** A day of the overview: its sleep, mood and what got done. */
export interface OverviewDay {
  day: string
  sleepMinutes: number
  mood: number | null
  tasksDone: number
  /** Measured tasks: the mean share of their red line, in %; null with none. */
  linePercent: number | null
}

export interface SleepInput {
  start: string
  end: string
  wakings: number
  awakeMinutes: number
}

export const wellbeingKeys = {
  all: ['wellbeing'] as const,
  days: (from: string, to: string) => ['wellbeing', 'days', from, to] as const,
  overview: (from: string, to: string) => ['wellbeing', 'overview', from, to] as const,
}

/** Every day from..to (inclusive), oldest first. */
export async function fetchDays(from: string, to: string): Promise<Day[]> {
  const { data } = await api.get<Day[]>('/wellbeing/days', { params: { from, to } })
  return data
}

/** Every day from..to: sleep, mood, tasks done, the line share. */
export async function fetchOverview(from: string, to: string): Promise<OverviewDay[]> {
  const { data } = await api.get<OverviewDay[]>('/wellbeing/overview', { params: { from, to } })
  return data
}

/** A new sleep, or (with an id) a change to one. */
export async function saveSleep(input: SleepInput, id?: string): Promise<Sleep> {
  const { data } = id
    ? await api.patch<Sleep>(`/wellbeing/sleeps/${id}`, input)
    : await api.post<Sleep>('/wellbeing/sleeps', input)
  return data
}

export async function deleteSleep(id: string): Promise<void> {
  await api.delete(`/wellbeing/sleeps/${id}`)
}

export async function saveMood(day: string, score: number, note: string | null): Promise<void> {
  await api.put(`/wellbeing/moods/${day}`, { score, note })
}

export async function deleteMood(day: string): Promise<void> {
  await api.delete(`/wellbeing/moods/${day}`)
}
