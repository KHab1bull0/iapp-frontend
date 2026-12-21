import { describe, expect, test } from 'vitest'
import { amountLabel, lineLabel } from './amount'

describe('amount labels', () => {
  test('the amount against the line, in the unit', () => {
    expect(amountLabel(7, 5, 'varaq')).toBe('7 / 5 varaq')
    expect(amountLabel(2.5, 5, 'km')).toBe('2.5 / 5 km')
  })
  test('no line: the amount alone', () => {
    expect(amountLabel(7, null, 'varaq')).toBe('7 varaq')
  })
  test('done with no amount (the calendar, or an older tick): a dash', () => {
    expect(amountLabel(null, 5, 'varaq')).toBe('— / 5 varaq')
    expect(amountLabel(null, null, 'varaq')).toBe('— varaq')
  })
  test("the line alone, for a task not done yet; nothing without one", () => {
    expect(lineLabel(5, 'varaq')).toBe('5 varaq')
    expect(lineLabel(null, 'varaq')).toBeNull()
  })
})
