import type { OverviewDay } from '../api/wellbeing'
import { formatMonthShort } from '@/core/lib/format'
import { addDays } from './sleep'

export type SleepBucket = 'under6' | '6to7' | '7to8' | '8plus'

export interface BucketRow {
  bucket: SleepBucket
  days: number
  /** Means to one decimal; null when no day of the bucket has one. */
  mood: number | null
  tasks: number | null
}

const BUCKETS: { bucket: SleepBucket; below: number }[] = [
  { bucket: 'under6', below: 360 },
  { bucket: '6to7', below: 420 },
  { bucket: '7to8', below: 480 },
  { bucket: '8plus', below: Infinity },
]

const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)

/** Days by the night slept (days with no sleep entered left out): the mood and tasks done on average. */
export function bySleep(days: OverviewDay[]): BucketRow[] {
  const slept = days.filter((d) => d.sleepMinutes > 0)
  return BUCKETS.map(({ bucket, below }, i) => {
    const above = i === 0 ? 0 : BUCKETS[i - 1].below
    const mine = slept.filter((d) => d.sleepMinutes >= above && d.sleepMinutes < below)
    return {
      bucket,
      days: mine.length,
      mood: mean(mine.flatMap((d) => (d.mood === null ? [] : [d.mood]))),
      tasks: mean(mine.map((d) => d.tasksDone)),
    }
  })
}

export interface NightAfter {
  nights: number
  /** The mean, in whole minutes; null with no nights. */
  minutes: number | null
}

/** A good day scores this or more, a bad one this or less. */
export const GOOD = 8
export const BAD = 5

/**
 * The night after a good day and after a bad one: the sleep of the next
 * date (a night counts for the morning it ends on), when it was entered.
 */
export function nextNight(days: OverviewDay[]): { afterGood: NightAfter; afterBad: NightAfter } {
  const byDay = new Map(days.map((d) => [d.day, d]))
  const after = (keep: (mood: number) => boolean): NightAfter => {
    const nights = days.flatMap((d) => {
      if (d.mood === null || !keep(d.mood)) return []
      const next = byDay.get(addDays(d.day, 1))
      return next && next.sleepMinutes > 0 ? [next.sleepMinutes] : []
    })
    const m = mean(nights)
    return { nights: nights.length, minutes: m === null ? null : Math.round(m) }
  }
  return { afterGood: after((m) => m >= GOOD), afterBad: after((m) => m <= BAD) }
}

/**
 * A day under the chart: just its number, short enough for ten across a
 * phone; with the month on the 1st and on the first day shown, to say which.
 */
export function dayTick(day: string, first: boolean): string {
  const n = String(Number(day.slice(8)))
  return first || n === '1' ? `${n} ${formatMonthShort(day.slice(0, 7))}` : n
}
