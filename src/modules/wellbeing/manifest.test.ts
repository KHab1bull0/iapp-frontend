import { describe, expect, test } from 'vitest'
import { wellbeing } from './manifest'
import { finance } from '@/modules/finance/manifest'

describe('module order and entry', () => {
  test('Holat lists its insights first, yet opens on the day itself', () => {
    expect(wellbeing.pages.map((p) => p.path)).toEqual(['/wellbeing/overview', '/wellbeing'])
    expect(wellbeing.entry ?? wellbeing.basePath).toBe('/wellbeing')
  })

  test('Finance opens on its transactions', () => {
    expect(finance.entry).toBe('/finance/transactions')
  })
})
