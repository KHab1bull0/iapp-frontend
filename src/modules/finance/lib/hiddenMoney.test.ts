import { afterEach, describe, expect, test } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { isMoneyHidden, setMoneyHiddenDefault, useMoneyHidden, useMoneyHiddenDefault } from './hiddenMoney'

afterEach(() => localStorage.clear())

describe('hidden money', () => {
  test('shown by default; each page hides on its own and keeps it', () => {
    const home = renderHook(() => useMoneyHidden('home'))
    const stats = renderHook(() => useMoneyHidden('stats'))
    expect(home.result.current[0]).toBe(false)
    act(() => home.result.current[1]())
    expect(home.result.current[0]).toBe(true)
    expect(stats.result.current[0]).toBe(false)
    // Kept for the next visit.
    expect(isMoneyHidden('home')).toBe(true)
    expect(renderHook(() => useMoneyHidden('home')).result.current[0]).toBe(true)
  })

  test("the setting is every page's default; changing it applies to all of them again", () => {
    const home = renderHook(() => useMoneyHidden('home'))
    const tx = renderHook(() => useMoneyHidden('transactions'))
    act(() => tx.result.current[1]()) // hidden on Transactions only
    const setting = renderHook(() => useMoneyHiddenDefault())

    act(() => setting.result.current[1](true))
    expect(setting.result.current[0]).toBe(true)
    expect(home.result.current[0]).toBe(true)
    expect(tx.result.current[0]).toBe(true)

    // A page can still show its own, and the default stays.
    act(() => home.result.current[1]())
    expect(home.result.current[0]).toBe(false)
    expect(isMoneyHidden('stats')).toBe(true)

    act(() => setMoneyHiddenDefault(false))
    expect(home.result.current[0]).toBe(false)
    expect(tx.result.current[0]).toBe(false)
  })
})
