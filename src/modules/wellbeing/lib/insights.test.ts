import { describe, expect, test } from 'vitest'
import type { OverviewDay } from '../api/wellbeing'
import { bySleep, dayTick, nextNight } from './insights'

const d = (day: string, sleepMinutes: number, mood: number | null, tasksDone = 0): OverviewDay => ({
  day,
  sleepMinutes,
  mood,
  tasksDone,
  linePercent: null,
})

describe('insights', () => {
  test('by the night slept: the mood and tasks done on average, and how many days', () => {
    const rows = bySleep([
      d('2026-12-01', 300, 4, 2),
      d('2026-12-02', 450, 7, 4),
      d('2026-12-03', 440, 8, 5),
      d('2026-12-04', 500, null, 6),
      d('2026-12-05', 0, 6, 3), // no sleep entered: left out
    ])
    expect(rows).toEqual([
      { bucket: 'under6', days: 1, mood: 4, tasks: 2 },
      { bucket: '6to7', days: 0, mood: null, tasks: null },
      { bucket: '7to8', days: 2, mood: 7.5, tasks: 4.5 },
      { bucket: '8plus', days: 1, mood: null, tasks: 6 },
    ])
  })

  test("the night after a good day and after a bad one: the next date's sleep", () => {
    expect(
      nextNight([
        d('2026-12-01', 400, 9),
        d('2026-12-02', 480, 4),
        d('2026-12-03', 360, 8),
        d('2026-12-04', 420, 3), // its next night isn't here yet
      ]),
    ).toEqual({ afterGood: { nights: 2, minutes: 450 }, afterBad: { nights: 1, minutes: 360 } })
  })

  test('nothing to go on: nulls', () => {
    expect(nextNight([])).toEqual({ afterGood: { nights: 0, minutes: null }, afterBad: { nights: 0, minutes: null } })
    expect(bySleep([]).every((r) => r.days === 0 && r.mood === null)).toBe(true)
  })

  test("the chart's day labels: the day's number, with the month on the 1st and on the first day shown", () => {
    expect(dayTick('2026-12-22', false)).toBe('22')
    expect(dayTick('2026-12-01', false)).toBe('1 Dec')
    expect(dayTick('2026-11-28', true)).toBe('28 Nov')
  })
})
