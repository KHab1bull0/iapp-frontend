import api from '@/core/api/axios'

/** The five daily prayers, in the day's order. */
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type PrayerName = (typeof PRAYERS)[number]

/** Each prayer's time (HH:MM) if prayed, else null. */
export type PrayerTimes = Record<PrayerName, string | null>

export interface PrayerDay {
  day: string
  times: PrayerTimes
}

export interface PrayerSettings {
  enabled: boolean
  /** The first day it was turned on; null if never. */
  startedOn: string | null
}

export interface PrayerStats {
  /** The first day counted; null with nothing to count. */
  from: string | null
  prayed: number
  /** Unmarked on a day that passed. */
  missed: number
  /** Unmarked today. */
  pending: number
  byPrayer: { prayer: PrayerName; prayed: number; missed: number }[]
}

export const prayersKeys = {
  all: ['prayers'] as const,
  settings: ['prayers', 'settings'] as const,
  days: (from: string, to: string) => ['prayers', 'days', from, to] as const,
  stats: (today: string, from: string | null) => ['prayers', 'stats', today, from] as const,
}

export async function fetchPrayerSettings(): Promise<PrayerSettings> {
  const { data } = await api.get<PrayerSettings>('/tasks/prayers/settings')
  return data
}

export async function setPrayerTracking(enabled: boolean, today: string): Promise<PrayerSettings> {
  const { data } = await api.put<PrayerSettings>('/tasks/prayers/settings', { enabled, today })
  return data
}

/** Every day from..to, oldest first. */
export async function fetchPrayerDays(from: string, to: string): Promise<PrayerDay[]> {
  const { data } = await api.get<PrayerDay[]>('/tasks/prayers/days', { params: { from, to } })
  return data
}

/** From `from` (null: since tracking began) to today. */
export async function fetchPrayerStats(today: string, from: string | null): Promise<PrayerStats> {
  const { data } = await api.get<PrayerStats>('/tasks/prayers/stats', {
    params: from ? { today, from } : { today },
  })
  return data
}

export async function markPrayer(day: string, prayer: PrayerName, time: string): Promise<void> {
  await api.put(`/tasks/prayers/${day}/${prayer}`, { time })
}

export async function unmarkPrayer(day: string, prayer: PrayerName): Promise<void> {
  await api.delete(`/tasks/prayers/${day}/${prayer}`)
}
