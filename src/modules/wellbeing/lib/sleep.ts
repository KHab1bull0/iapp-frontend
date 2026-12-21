import type { Lang } from '@/core/i18n'

/** Minutes since the epoch of a wall-clock "2026-12-22T07:00", as if it were UTC: only differences matter. */
export function minuteOf(v: string): number {
  const [date, time] = v.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return Date.UTC(y, m - 1, d, h, min) / 60_000
}

/** "YYYY-MM-DD" moved by `n` days. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** 470 → "7 h 50 m" ("7 soat 50 daqiqa"); whole hours without the minutes. */
export function formatMinutes(total: number, lang: Lang): string {
  const [h, m] = lang === 'uz' ? ['soat', 'daqiqa'] : ['h', 'm']
  const hours = Math.floor(total / 60)
  const mins = total % 60
  if (hours === 0) return `${mins} ${m}`
  return mins === 0 ? `${hours} ${h}` : `${hours} ${h} ${mins} ${m}`
}

/** "HH:MM" of a wall-clock time. */
export const clockOf = (v: string) => v.slice(11, 16)

/**
 * The stretch of time a day's line shows, in minutes: from 18:00 the evening
 * before to 18:00 of the day (a night in the middle, the afternoon after),
 * widened to take in any sleep that runs past either end.
 */
export function lineSpan(day: string, sleeps: { start: string; end: string }[]): { from: number; to: number } {
  let from = minuteOf(`${addDays(day, -1)}T18:00`)
  let to = minuteOf(`${day}T18:00`)
  for (const s of sleeps) {
    from = Math.min(from, minuteOf(s.start))
    to = Math.max(to, minuteOf(s.end))
  }
  return { from, to }
}
