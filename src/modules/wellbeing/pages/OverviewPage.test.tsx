import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { OverviewPage } from './OverviewPage'

const api = vi.hoisted(() => ({ fetchOverview: vi.fn() }))
vi.mock('../api/wellbeing', async (orig) => ({ ...(await orig<object>()), ...api }))

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('OverviewPage', () => {
  test('one chart with series to hide, and the answers under it', async () => {
    api.fetchOverview.mockResolvedValue([
      { day: '2026-12-20', sleepMinutes: 450, mood: 7, tasksDone: 4, linePercent: 80 },
      { day: '2026-12-21', sleepMinutes: 440, mood: 8, tasksDone: 4, linePercent: null },
      { day: '2026-12-22', sleepMinutes: 300, mood: 4, tasksDone: 1, linePercent: 40 },
    ])
    renderPage()
    expect(await screen.findByRole('img', { name: 'Sleep, mood and tasks done by day' })).toBeTruthy()
    const series = screen.getByRole('group', { name: 'Shown' })
    const mood = within(series).getByRole('button', { name: 'Mood' })
    expect(mood.getAttribute('aria-pressed')).toBe('true')
    // Every series is on to start with, the red line's share too.
    expect(within(series).getByRole('button', { name: 'Red line, %' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(mood)
    expect(mood.getAttribute('aria-pressed')).toBe('false')
    const answers = screen.getByRole('region', { name: 'By the night slept' })
    expect(within(answers).getByText('7–8 h')).toBeTruthy()
    expect(within(answers).getByText('mood 7.5 · 4 tasks · 2 days')).toBeTruthy()
    expect(within(answers).getByText('mood 4 · 1 task · 1 day')).toBeTruthy()
    expect(screen.getByText(/After a good day \(8\+\): 5 h/)).toBeTruthy()
  })

  test('a range with nothing entered still shows, with dashes', async () => {
    api.fetchOverview.mockResolvedValue([{ day: '2026-12-22', sleepMinutes: 0, mood: null, tasksDone: 0, linePercent: null }])
    renderPage()
    expect(await screen.findByRole('img', { name: 'Sleep, mood and tasks done by day' })).toBeTruthy()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  test('the period switch asks for that many days', async () => {
    api.fetchOverview.mockResolvedValue([])
    renderPage()
    await waitFor(() => expect(api.fetchOverview).toHaveBeenCalled())
    const [from30, to] = api.fetchOverview.mock.calls[0] as [string, string]
    fireEvent.click(screen.getByRole('button', { name: '90 days' }))
    await waitFor(() => expect(api.fetchOverview).toHaveBeenCalledTimes(2))
    const [from90, to90] = api.fetchOverview.mock.calls[1] as [string, string]
    expect(to90).toBe(to)
    const span = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000 + 1
    expect(span(from30, to)).toBe(30)
    expect(span(from90, to)).toBe(90)
  })

  test('ten days fit the width; more scroll sideways, opening on the latest', async () => {
    const days = Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      sleepMinutes: 420,
      mood: 7,
      tasksDone: 3,
      linePercent: null,
    }))
    api.fetchOverview.mockResolvedValue(days)
    renderPage()
    const chart = await screen.findByRole('img', { name: 'Sleep, mood and tasks done by day' })
    await waitFor(() => expect((chart.firstElementChild as HTMLElement).style.width).toBe('300%'))
    api.fetchOverview.mockResolvedValue(days.slice(0, 8))
    fireEvent.click(screen.getByRole('button', { name: '14 days' }))
    await waitFor(() => expect((chart.firstElementChild as HTMLElement).style.width).toBe('100%'))
  })

  test('a range of my own: From and To, the last week to start with', async () => {
    api.fetchOverview.mockResolvedValue([])
    renderPage()
    await waitFor(() => expect(api.fetchOverview).toHaveBeenCalledTimes(1))
    const to = (api.fetchOverview.mock.calls[0] as [string, string])[1]
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }))
    expect(screen.getByRole('button', { name: /^From: / })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^To: / })).toBeTruthy()
    await waitFor(() => expect(api.fetchOverview).toHaveBeenCalledTimes(2))
    const [from, to2] = api.fetchOverview.mock.calls[1] as [string, string]
    expect(to2).toBe(to)
    expect((Date.parse(to2) - Date.parse(from)) / 86_400_000 + 1).toBe(7)
  })
})
