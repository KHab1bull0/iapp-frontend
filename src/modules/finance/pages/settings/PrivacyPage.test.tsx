import { afterEach, describe, expect, test } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { isMoneyHidden, useMoneyHidden } from '@/modules/finance/lib/hiddenMoney'
import { renderHook, act } from '@testing-library/react'
import { PrivacyPage } from './PrivacyPage'

afterEach(() => localStorage.clear())

describe('PrivacyPage', () => {
  test('a switch for amounts to start hidden everywhere; it stays, and resets the pages', () => {
    // Shown on Statistics by its own eye earlier.
    const stats = renderHook(() => useMoneyHidden('stats'))
    act(() => stats.result.current[1]())
    act(() => stats.result.current[1]())
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    )
    const sw = screen.getByRole('switch', { name: 'Amounts start hidden' })
    expect(sw.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(sw)
    expect(sw.getAttribute('aria-checked')).toBe('true')
    expect(localStorage.getItem('iapp-money-hidden')).toBe('true')
    for (const page of ['home', 'stats', 'transactions'] as const) expect(isMoneyHidden(page)).toBe(true)
  })
})
