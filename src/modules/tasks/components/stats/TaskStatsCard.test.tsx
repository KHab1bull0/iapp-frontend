import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Task, TaskStats } from '@/modules/tasks/api/tasks'
import { habit } from '@/modules/tasks/test-data'
import { TaskStatsCard } from './TaskStatsCard'

const api = vi.hoisted(() => ({ fetchTaskStats: vi.fn() }))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...api }))

const STATS: TaskStats = {
  total: 12,
  firstDoneOn: '2026-09-01',
  lastDoneOn: '2026-11-06',
  daily: [
    { day: '2026-11-04', count: 1 },
    { day: '2026-11-05', count: 0 },
    { day: '2026-11-06', count: 2 },
  ],
}

function renderCard(task?: Task) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TaskStatsCard taskId="t1" task={task} />
    </QueryClientProvider>,
  )
}

describe('TaskStatsCard', () => {
  test('only the activity, its days done in the heading: no streak, no legend', async () => {
    api.fetchTaskStats.mockResolvedValue(STATS)
    renderCard()
    expect(await screen.findByRole('heading', { name: 'Activity · 12 days' })).toBeTruthy()
    expect(screen.getByRole('img', { name: /active days/ })).toBeTruthy()
    expect(screen.queryByText(/Best:/)).toBeNull()
    expect(screen.queryByText('Less')).toBeNull()
    expect(screen.queryByText('More')).toBeNull()
    expect(api.fetchTaskStats).toHaveBeenCalledWith('t1', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })

  test('says so when the task was never done', async () => {
    api.fetchTaskStats.mockResolvedValue({ ...STATS, total: 0, firstDoneOn: null })
    renderCard()
    expect(await screen.findByText('Each day you do it is marked here.')).toBeTruthy()
    expect(screen.queryByRole('img', { name: /active days/ })).toBeNull()
  })
})

describe('TaskStatsCard: a habit', () => {
  const READ = habit('read')

  test('the heatmap titles each day', async () => {
    api.fetchTaskStats.mockResolvedValue({
      ...STATS,
      daily: [
        { day: '2026-11-05', count: 0 },
        { day: '2026-11-06', count: 1 },
      ],
    })
    renderCard(READ)
    // Done or not: one task is ticked at most once a day.
    expect(await screen.findByTitle(/: not done$/)).toBeTruthy()
    expect(screen.getByTitle(/: done$/)).toBeTruthy()
  })


  test('while the numbers load: the card in outline', () => {
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderCard(READ)
    const card = screen.getByRole('region', { name: 'Task statistics' })
    expect(card.getAttribute('aria-busy')).toBe('true')
    expect(within(card).getByText('Loading…')).toBeTruthy()
    expect(within(card).queryByText('12 days in all')).toBeNull()
  })
})

describe('TaskStatsCard: a measured task', () => {
  test('offers a third kind, Amount: the bars of each day with its red line', async () => {
    localStorage.removeItem('iapp-task-stat-view')
    api.fetchTaskStats.mockResolvedValue({
      ...STATS,
      daily: [
        { day: '2026-11-05', count: 1, amount: 3, target: 5 },
        { day: '2026-11-06', count: 1, amount: 8, target: 10 },
      ],
    })
    renderCard({ ...habit('read'), unit: 'varaq', target: 10 })
    const kinds = await screen.findByRole('group', { name: 'Kind of record' })
    fireEvent.click(within(kinds).getByRole('button', { name: 'Amount' }))
    expect(screen.getByRole('img', { name: 'Amount, varaq' })).toBeTruthy()
    localStorage.removeItem('iapp-task-stat-view')
  })

  test('a task without a unit has two kinds only, even if Amount was picked before', async () => {
    localStorage.setItem('iapp-task-stat-view', '"amount"')
    api.fetchTaskStats.mockResolvedValue(STATS)
    renderCard(habit('read'))
    const kinds = await screen.findByRole('group', { name: 'Kind of record' })
    expect(within(kinds).getAllByRole('button')).toHaveLength(2)
    expect(screen.getByRole('img', { name: /active days/ })).toBeTruthy()
    localStorage.removeItem('iapp-task-stat-view')
  })
})
