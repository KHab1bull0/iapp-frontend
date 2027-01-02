import { expect, test } from 'vitest'
import { localClock } from './format'

test('a saved moment as the local wall clock, not UTC', () => {
  const at = new Date(2027, 0, 2, 11, 7)
  expect(localClock(at.toISOString())).toBe('11:07')
})

test('nothing saved: empty', () => {
  expect(localClock(undefined)).toBe('')
})
