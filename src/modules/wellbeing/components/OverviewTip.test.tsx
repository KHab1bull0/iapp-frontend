import { describe, expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OverviewTip } from './OverviewTip'

const row = { day: '2026-12-22', sleep: 7.8, sleepMinutes: 470, mood: 8, tasks: 4, line: 80 }

describe('OverviewTip', () => {
  test("the day, then each shown series' value in its own words, its colour beside it", () => {
    render(
      <OverviewTip
        active
        label="2026-12-22"
        payload={[
          { dataKey: 'sleep', value: 7.8, color: '#60a5fa', payload: row },
          { dataKey: 'mood', value: 8, color: '#f59e0b', payload: row },
          { dataKey: 'tasks', value: 4, color: '#16a34a', payload: row },
          { dataKey: 'line', value: 80, color: '#ef4444', payload: row },
        ]}
      />,
    )
    expect(screen.getByText('22 Dec')).toBeTruthy()
    expect(screen.getByText('7 h 50 m')).toBeTruthy()
    expect(screen.getByText('8/10')).toBeTruthy()
    expect(screen.getByText('4')).toBeTruthy()
    expect(screen.getByText('80%')).toBeTruthy()
    expect(screen.getByText('Mood')).toBeTruthy()
  })

  test('a day with nothing entered says so per series; nothing while not hovered', () => {
    const empty = { ...row, sleep: null, sleepMinutes: 0, mood: null }
    const { container, rerender } = render(
      <OverviewTip active label="2026-12-22" payload={[{ dataKey: 'mood', value: null, color: '#f59e0b', payload: empty }]} />,
    )
    expect(screen.getByText('—')).toBeTruthy()
    rerender(<OverviewTip active={false} payload={[]} />)
    expect(container.textContent).toBe('')
  })
})
