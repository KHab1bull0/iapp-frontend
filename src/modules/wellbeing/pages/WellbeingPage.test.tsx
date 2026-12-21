import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { todayYmd } from '@/core/lib/format'
import type { Day } from '../api/wellbeing'
import { WellbeingPage } from './WellbeingPage'

const api = vi.hoisted(() => ({ fetchDays: vi.fn() }))
vi.mock('../api/wellbeing', async (orig) => ({ ...(await orig<object>()), ...api }))

const yesterday = (() => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})()
const empty = (day: string): Day => ({ day, sleeps: [], sleepMinutes: 0, mood: null })

describe('WellbeingPage', () => {
  test('the days newest first: each its sleeps on a line, the total and the mood; an empty day says so', async () => {
    const today = todayYmd()
    api.fetchDays.mockResolvedValue([
      empty(yesterday),
      {
        day: today,
        sleeps: [
          { id: 's1', day: today, start: `${yesterday}T23:30`, end: `${today}T07:00`, wakings: 1, awakeMinutes: 20, minutes: 430 },
          { id: 's2', day: today, start: `${today}T14:00`, end: `${today}T14:40`, wakings: 0, awakeMinutes: 0, minutes: 40 },
        ],
        sleepMinutes: 470,
        mood: { score: 8, note: 'Yaxshi kun' },
      },
    ])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <WellbeingPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const rows = await screen.findAllByRole('listitem')
    expect(rows).toHaveLength(2)
    const first = rows[0]
    expect(within(first).getByText('7 h 50 m')).toBeTruthy()
    expect(within(first).getByText('8/10')).toBeTruthy()
    expect(within(first).getByText('Yaxshi kun')).toBeTruthy()
    expect(within(first).getAllByRole('img', { name: /^Sleep / })).toHaveLength(2)
    expect(within(first).getByRole('img', { name: 'Sleep 23:30–07:00, woke 1 time, 20 m awake' })).toBeTruthy()
    expect(within(rows[1]).getByText('Nothing yet')).toBeTruthy()
  })

  test('each day adds a sleep, opens a sleep to change it, and rates the day', async () => {
    const today = todayYmd()
    api.fetchDays.mockResolvedValue([
      {
        day: today,
        sleeps: [{ id: 's1', day: today, start: `${yesterday}T23:30`, end: `${today}T07:00`, wakings: 0, awakeMinutes: 0, minutes: 450 }],
        sleepMinutes: 450,
        mood: null,
      },
    ])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <WellbeingPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const row = (await screen.findAllByRole('listitem'))[0]
    fireEvent.click(within(row).getByRole('button', { name: /23:30–07:00/ }))
    expect(await screen.findByRole('dialog', { name: 'Edit sleep' })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    fireEvent.click(within(row).getByRole('button', { name: 'Add sleep' }))
    expect(await screen.findByRole('dialog', { name: 'Sleep' })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    fireEvent.click(within(row).getByRole('button', { name: 'Mood' }))
    expect(await screen.findByRole('dialog', { name: 'How was the day?' })).toBeTruthy()
  })
})
