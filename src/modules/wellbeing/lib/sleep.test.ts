import { describe, expect, test } from 'vitest'
import { formatMinutes, lineSpan, minuteOf } from './sleep'

describe('sleep helpers', () => {
  test('minutes as hours and minutes, in either language', () => {
    expect(formatMinutes(470, 'uz')).toBe('7 soat 50 daqiqa')
    expect(formatMinutes(45, 'uz')).toBe('45 daqiqa')
    expect(formatMinutes(120, 'uz')).toBe('2 soat')
    expect(formatMinutes(470, 'en')).toBe('7 h 50 m')
    expect(formatMinutes(45, 'en')).toBe('45 m')
    expect(formatMinutes(120, 'en')).toBe('2 h')
    expect(formatMinutes(0, 'en')).toBe('0 m')
  })

  test("a day's line runs from 18:00 the evening before to 18:00, wider when a sleep runs past", () => {
    const base = lineSpan('2026-12-22', [])
    expect(base.to - base.from).toBe(24 * 60)
    expect(base.from).toBe(minuteOf('2026-12-21T18:00'))
    const wide = lineSpan('2026-12-22', [{ start: '2026-12-22T17:00', end: '2026-12-22T19:00' }])
    expect(wide.to).toBe(minuteOf('2026-12-22T19:00'))
    const early = lineSpan('2026-12-22', [{ start: '2026-12-21T16:30', end: '2026-12-22T06:00' }])
    expect(early.from).toBe(minuteOf('2026-12-21T16:30'))
  })
})
