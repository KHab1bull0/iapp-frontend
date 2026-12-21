import { beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { addDaysYmd, todayYmd } from '@/core/lib/format'
import type { Task } from '@/modules/tasks/api/tasks'
import { TaskDetailPage } from './TaskDetailPage'

const api = vi.hoisted(() => ({
  fetchTask: vi.fn(),
  fetchTaskStats: vi.fn(),
  fetchTaskTrend: vi.fn(),
  pauseTask: vi.fn(),
  resumeTask: vi.fn(),
}))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...api }))
// The user's task groups: none, unless a test gives some.
const groupsApi = vi.hoisted(() => ({ fetchGroups: vi.fn().mockResolvedValue([]) }))
vi.mock('@/modules/tasks/api/groups', async (orig) => ({ ...(await orig<object>()), ...groupsApi }))

const task = (over: Partial<Task> = {}): Task => ({
  id: 'a',
  title: 'Read',
  note: 'Before bed',
  dueDate: todayYmd(),
  dueTime: '21:00',
  remindBefore: 15,
  repeatMode: 'schedule',
  repeatUnit: 'day',
  repeatEvery: 1,
  repeatWeekdays: null,
  repeatMonthDay: null,
  completedAt: null,
  createdAt: '2026-09-14T08:30:00.000Z',
  updatedAt: '',
  isHabit: true,
  identity: 'I am a reader',
  cue: null,
  progress: null,
  groupId: null,
  ...over,
})

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/tasks/a']}>
        <Routes>
          <Route path="/tasks/:id" element={<TaskDetailPage />} />
          <Route path="/tasks/:id/edit" element={<p>edit page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('TaskDetailPage', () => {
  beforeEach(() => {
    groupsApi.fetchGroups.mockResolvedValue([])
  })

  test('shows the task in full and its record', async () => {
    api.fetchTask.mockResolvedValue(task())
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Read' })).toBeTruthy()
    expect(screen.getByText('Before bed')).toBeTruthy()
    expect(screen.getByText('21:00')).toBeTruthy()
    expect(screen.getByText('Every day')).toBeTruthy()
    expect(screen.getByText('I am a reader')).toBeTruthy()
    // The day it started.
    expect(screen.getByText('Started').nextElementSibling?.textContent).toMatch(/2026/)
    expect(screen.getByRole('region', { name: 'Task statistics' })).toBeTruthy()
    expect(screen.getByText('Reminder').nextElementSibling?.textContent).toBe('15 minutes before')
  })

  test('"No reminder" is shown as such', async () => {
    api.fetchTask.mockResolvedValue(task({ remindBefore: null }))
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect((await screen.findByText('Reminder')).nextElementSibling?.textContent).toBe('No reminder')
  })

  test('a task without a time has no reminder row', async () => {
    api.fetchTask.mockResolvedValue(task({ dueTime: null, remindBefore: 60 }))
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Read' })).toBeTruthy()
    expect(screen.queryByText('Reminder')).toBeNull()
  })

  test('the calendar of days done is always there, whether the task is behind or not', async () => {
    api.fetchTask.mockResolvedValue(task({ dueDate: addDaysYmd(todayYmd(), 3) }))
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    const days = await screen.findByRole('region', { name: 'Days done' })
    expect(screen.getByRole('grid')).toBeTruthy()
    // Just the calendar: no heading or hint above it, and the compact one.
    expect(days.querySelector('h2')).toBeNull()
    expect(screen.queryByText('Tap a day to mark it')).toBeNull()
    expect(days.querySelector('[class*="compact"]')).toBeTruthy()
  })

  test('Edit opens the editor', async () => {
    api.fetchTask.mockResolvedValue(task())
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    // On a wide screen (the test's default) the editor is the side panel, with the form only.
    expect(await screen.findByText('Edit task')).toBeTruthy()
    expect(((await screen.findByLabelText('Title')) as HTMLTextAreaElement).value).toBe('Read')
  })

  test('a task in a group says which; one without has no group row', async () => {
    groupsApi.fetchGroups.mockResolvedValue([{ id: 'g1', name: 'Home', createdAt: '' }])
    api.fetchTask.mockResolvedValue(task({ groupId: 'g1' }))
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect((await screen.findByText('Group')).nextElementSibling?.textContent).toBe('Home')
    cleanup()

    api.fetchTask.mockResolvedValue(task())
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Read' })).toBeTruthy()
    expect(screen.queryByText('Group')).toBeNull()
  })

  test('says so when the task is gone', async () => {
    api.fetchTask.mockRejectedValue(new Error('404'))
    renderPage()
    expect(await screen.findByText('Task not found. It may have been deleted.')).toBeTruthy()
  })

  test('the details first, the name plainly at their top (no card of its own); then its record and its calendar', async () => {
    api.fetchTask.mockResolvedValue(task())
    api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    await screen.findByRole('heading', { name: 'Read' })
    const details = screen.getByRole('region', { name: 'Details' })
    // The name, then the note, then the facts, all in the one card.
    expect(within(details).getByRole('heading', { name: 'Read' })).toBeTruthy()
    expect(details.textContent).toMatch(/^Read.*Before bed.*21:00/)
    const order = ['Details', 'Task statistics', 'Days done'].map((name) => screen.getByRole('region', { name }))
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect(screen.getAllByRole('heading', { name: 'Read' })).toHaveLength(1)
  })

  test('the record has two kinds: the heatmap, or the trend (a running score), picked by a chip after "Activity"', async () => {
    localStorage.removeItem('iapp-task-stat-view')
    api.fetchTask.mockResolvedValue(task())
    api.fetchTaskStats.mockResolvedValue({
      total: 2,
      firstDoneOn: '2026-11-01',
      lastDoneOn: '2026-11-02',
      daily: [{ day: todayYmd(), count: 1 }],
    })
    api.fetchTaskTrend.mockResolvedValue({
      points: [
        { day: '2026-11-01', value: 1 },
        { day: '2026-11-02', value: 2 },
        { day: '2026-11-03', value: 1 },
      ],
    })
    renderPage()
    // Found once the record is in (the region in outline comes first).
    const kinds = await screen.findByRole('group', { name: 'Kind of record' })
    const record = kinds.closest('section')!
    expect(within(kinds).getByRole('button', { name: 'Calendar' }).getAttribute('aria-pressed')).toBe('true')
    // "Activity · N days" on the left; the chip where the total used to be.
    expect(within(record).getByRole('heading', { name: 'Activity · 2 days' })).toBeTruthy()
    expect(within(record).queryByText('2 days in all')).toBeNull()
    expect(api.fetchTaskTrend).not.toHaveBeenCalled()

    fireEvent.click(within(kinds).getByRole('button', { name: 'Trend' }))
    expect(await within(record).findByRole('img', { name: /Score now: 1/ })).toBeTruthy()
    expect(api.fetchTaskTrend).toHaveBeenCalledWith('a', todayYmd())
    // No text under the line.
    expect(within(record).queryByText(/A day done/)).toBeNull()
    expect(localStorage.getItem('iapp-task-stat-view')).toBe('"trend"')
    localStorage.removeItem('iapp-task-stat-view')
  })

  describe('the draft', () => {
    test('a task can be put in the draft from its page', async () => {
      api.fetchTask.mockResolvedValue(task())
      api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
      api.pauseTask.mockResolvedValue(task({ pausedAt: '2026-12-02T08:00:00Z' }))
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: 'Move to draft' }))
      await waitFor(() => expect(api.pauseTask).toHaveBeenCalledWith('a', todayYmd()))
    })

    test('a task in the draft says so, and can be woken', async () => {
      api.fetchTask.mockResolvedValue(task({ pausedAt: '2026-12-01T08:00:00Z' }))
      api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
      api.resumeTask.mockResolvedValue(task())
      renderPage()
      expect(await screen.findByText(/off Today/)).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Move to draft' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Make active' }))
      await waitFor(() => expect(api.resumeTask).toHaveBeenCalledWith('a', todayYmd()))
    })

    test('a done task has no draft button', async () => {
      api.fetchTask.mockResolvedValue(task({ repeatMode: 'none', completedAt: '2026-12-01T08:00:00Z' }))
      api.fetchTaskStats.mockReturnValue(new Promise(() => {}))
      renderPage()
      await screen.findByRole('heading', { name: 'Read' })
      expect(screen.queryByRole('button', { name: 'Move to draft' })).toBeNull()
    })
  })
})
