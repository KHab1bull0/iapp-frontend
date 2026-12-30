import { describe, expect, test } from 'vitest'
import { prayerTimes } from './times'

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))

describe('prayerTimes (Tashkent, worked out on the device)', () => {
  test('a winter day: in the day’s order, near the timetable', () => {
    const t = prayerTimes('2026-12-30')
    const order = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map(minutes)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    // Within a quarter of an hour of the published times for the day.
    expect(Math.abs(minutes(t.fajr) - minutes('06:22'))).toBeLessThan(15)
    expect(Math.abs(minutes(t.dhuhr) - minutes('12:25'))).toBeLessThan(15)
    expect(Math.abs(minutes(t.maghrib) - minutes('17:00'))).toBeLessThan(15)
  })

  test('a summer day: an early dawn and a late dusk', () => {
    const t = prayerTimes('2026-06-21')
    expect(minutes(t.fajr)).toBeLessThan(minutes('04:00'))
    expect(minutes(t.maghrib)).toBeGreaterThan(minutes('19:45'))
  })
})
