import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { todayYmd } from '@/core/lib/format'
import type { Task } from '@/modules/tasks/api/tasks'
import { AllTasksPage } from './AllTasksPage'

const api = vi.hoisted(() => ({
  fetchTasks: vi.fn(),
  // An unfolded task shows its record: days done and the trend.
  fetchTaskStats: vi.fn().mockResolvedValue({ total: 3, firstDoneOn: null, lastDoneOn: null, daily: [] }),
  fetchTaskTrend: vi.fn().mockResolvedValue({ points: [] }),
}))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...api }))
const groupsApi = vi.hoisted(() => ({ fetchGroups: vi.fn().mockResolvedValue([]) }))
vi.mock('@/modules/tasks/api/groups', async (orig) => ({ ...(await orig<object>()), ...groupsApi }))

const t = (id: string, dueDate: string | null, groupId: string | null = null): Task => ({
  id, title: id.toUpperCase(), note: null, dueDate, dueTime: null, remindBefore: 15, repeatMode: 'none', repeatUnit: null,
  repeatEvery: null, repeatWeekdays: null, repeatMonthDay: null, completedAt: null, createdAt: '', updatedAt: '',
  isHabit: false, identity: null, cue: null, progress: null, groupId,
})

/** The active list as given; nothing in the draft. */
const activeOnly = (list: Task[]) =>
  api.fetchTasks.mockImplementation((status: string) => Promise.resolve(status === 'paused' ? [] : list))

describe('AllTasksPage', () => {
  test('is only the list of tasks: no ticking, no completed section', async () => {
    activeOnly([t('a', todayYmd()), t('b', null)])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('A')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Complete / })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Completed' })).toBeNull()
    expect(api.fetchTasks).toHaveBeenCalledWith('active', todayYmd())
    expect(api.fetchTasks).not.toHaveBeenCalledWith('done', expect.anything())
  })

  test('the groups in outline, without ticks, while the tasks load', () => {
    api.fetchTasks.mockReturnValue(new Promise(() => {}))
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const busy = screen.getByText('Loading…').closest('[aria-busy="true"]')
    expect(busy).toBeTruthy()
    // Not the empty state: nothing says "no tasks" before the list is known.
    expect(screen.queryByText('No tasks yet')).toBeNull()
  })

  test("with groups in use, the sections are the user's groups, then No group, each by due", async () => {
    groupsApi.fetchGroups.mockResolvedValueOnce([
      { id: 'g1', name: 'Ish', createdAt: '' },
      { id: 'g2', name: 'Uy', createdAt: '' },
    ])
    activeOnly([t('a', todayYmd(), 'g2'), t('b', todayYmd()), t('c', null, 'g1')])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'Ish' })).toBeTruthy()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Ish', 'Uy', 'No group'])
    // Not by when they're due any more.
    expect(screen.queryByRole('heading', { name: 'Today' })).toBeNull()
  })

  test('with groups in use, a task whose day passed stays in its group: no "Not done" section', async () => {
    groupsApi.fetchGroups.mockResolvedValueOnce([{ id: 'g1', name: 'Ish', createdAt: '' }])
    activeOnly([t('old', '2020-01-01', 'g1'), t('a', todayYmd(), 'g1')])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const ish = (await screen.findByRole('heading', { name: 'Ish' })).closest('section')!
    expect(ish.textContent).toContain('OLD')
    expect(screen.queryByText('Not done')).toBeNull()
  })

  test('a group with no tasks yet still shows, at the very end of the list', async () => {
    groupsApi.fetchGroups.mockResolvedValueOnce([
      { id: 'g1', name: 'Ish', createdAt: '' },
      { id: 'g2', name: 'Uy', createdAt: '' },
      { id: 'g3', name: 'Sport', createdAt: '' },
    ])
    activeOnly([t('a', todayYmd()), t('b', todayYmd(), 'g2')])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'Ish' })).toBeTruthy()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Uy', 'No group', 'Ish', 'Sport'])
  })

  test('says how many are active and how many in the draft; the draft folds at the end', async () => {
    api.fetchTasks.mockImplementation((status: string) =>
      Promise.resolve(
        status === 'paused'
          ? [{ ...t('p', '2026-11-01'), pausedAt: '2026-11-20T08:00:00Z' }]
          : [t('a', todayYmd()), t('b', null)],
      ),
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('2 active · 1 in the draft')).toBeTruthy()
    expect(api.fetchTasks).toHaveBeenCalledWith('paused', todayYmd())
    const fold = screen.getByRole('button', { name: /Draft/ })
    expect(fold.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('P')).toBeNull()
    fireEvent.click(fold)
    expect(screen.getByText('P')).toBeTruthy()
  })

  test('with nothing in the draft: no fold, and the count says none', async () => {
    api.fetchTasks.mockImplementation((status: string) =>
      Promise.resolve(status === 'paused' ? [] : [t('a', todayYmd())]),
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('1 active · 0 in the draft')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Draft/ })).toBeNull()
  })

  describe('folding a group', () => {
    const KEY = 'iapp-all-collapsed'
    const renderAll = () =>
      render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <AllTasksPage />
          </MemoryRouter>
        </QueryClientProvider>,
      )

    test("each group's header folds its tasks away and back, and stays folded next time", async () => {
      localStorage.removeItem(KEY)
      groupsApi.fetchGroups.mockResolvedValue([
        { id: 'g1', name: 'Ish', createdAt: '' },
        { id: 'g2', name: 'Uy', createdAt: '' },
      ])
      activeOnly([t('a', todayYmd(), 'g1'), t('b', todayYmd(), 'g2')])
      const first = renderAll()
      const ish = await screen.findByRole('button', { name: /Ish/ })
      expect(ish.getAttribute('aria-expanded')).toBe('true')
      fireEvent.click(ish)
      expect(ish.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText('A')).toBeNull()
      expect(screen.getByText('B')).toBeTruthy()
      expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(['g1'])
      first.unmount()

      renderAll()
      expect((await screen.findByRole('button', { name: /Ish/ })).getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText('A')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: /Ish/ }))
      expect(screen.getByText('A')).toBeTruthy()
      groupsApi.fetchGroups.mockResolvedValue([])
    })

    test("Today's folded groups are its own: folding here doesn't fold there", async () => {
      localStorage.setItem('iapp-today-collapsed', JSON.stringify(['g1']))
      localStorage.removeItem(KEY)
      groupsApi.fetchGroups.mockResolvedValue([{ id: 'g1', name: 'Ish', createdAt: '' }])
      activeOnly([t('a', todayYmd(), 'g1')])
      renderAll()
      expect((await screen.findByRole('button', { name: /Ish/ })).getAttribute('aria-expanded')).toBe('true')
      groupsApi.fetchGroups.mockResolvedValue([])
      localStorage.removeItem('iapp-today-collapsed')
    })
  })

  describe('the list view', () => {
    const renderAll = () =>
      render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <AllTasksPage />
          </MemoryRouter>
        </QueryClientProvider>,
      )

    test('cards by default; the list view writes every task as one line, group after group, no cards', async () => {
      localStorage.removeItem('iapp-tasks-view-all')
      groupsApi.fetchGroups.mockResolvedValue([
        { id: 'g1', name: 'Ish', createdAt: '' },
        { id: 'g2', name: 'Uy', createdAt: '' },
      ])
      activeOnly([t('b', todayYmd(), 'g2'), t('a', todayYmd(), 'g1'), t('c', null)])
      const first = renderAll()
      const view = await screen.findByRole('group', { name: 'View' })
      expect(within(view).getByRole('button', { name: 'Cards' }).getAttribute('aria-pressed')).toBe('true')
      fireEvent.click(within(view).getByRole('button', { name: 'List' }))

      const sheet = screen.getByRole('list', { name: 'All tasks' })
      expect(within(sheet).getAllByRole('listitem').map((li) => li.textContent?.[0])).toEqual([
        'A',
        'B',
        'C',
      ])
      // No section headers or folds in this view.
      expect(screen.queryByRole('button', { name: /Ish/ })).toBeNull()
      expect(localStorage.getItem('iapp-tasks-view-all')).toBe('"list"')

      first.unmount()
      renderAll()
      expect(await screen.findByRole('list', { name: 'All tasks' })).toBeTruthy()
      groupsApi.fetchGroups.mockResolvedValue([])
      localStorage.removeItem('iapp-tasks-view-all')
    })
  })

  test('in the list, a tap unfolds the task: its note, time, how it repeats, and ways to edit or open it', async () => {
    localStorage.setItem('iapp-tasks-view-all', '"list"')
    activeOnly([
      { ...t('a', todayYmd()), note: 'Before bed', dueTime: '21:00', repeatMode: 'schedule', repeatUnit: 'day', repeatEvery: 1 },
      t('b', null),
    ])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const line = await screen.findByRole('button', { name: /^A/ })
    expect(line.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Before bed')).toBeNull()
    fireEvent.click(line)
    expect(line.getAttribute('aria-expanded')).toBe('true')
    const more = screen.getByRole('region', { name: 'A' })
    expect(within(more).getByText('Before bed')).toBeTruthy()
    expect(within(more).getByText('Every day')).toBeTruthy()
    expect(within(more).getByText('21:00')).toBeTruthy()
    expect(within(more).getByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(within(more).getByRole('button', { name: 'Details' })).toBeTruthy()
    // A one-off says so.
    fireEvent.click(screen.getByRole('button', { name: /^B/ }))
    expect(within(screen.getByRole('region', { name: 'B' })).getByText('Once')).toBeTruthy()
    // Tapped again: folded.
    fireEvent.click(line)
    expect(screen.queryByText('Before bed')).toBeNull()
    localStorage.removeItem('iapp-tasks-view-all')
  })

  test("an unfolded line also shows the task's record and its calendar, without going to its page", async () => {
    localStorage.setItem('iapp-tasks-view-all', '"list"')
    activeOnly([t('a', todayYmd())])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(api.fetchTaskStats).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: /^A/ }))
    const more = screen.getByRole('region', { name: 'A' })
    expect(within(more).getByRole('region', { name: 'Task statistics' })).toBeTruthy()
    expect(within(more).getByRole('region', { name: 'Days done' })).toBeTruthy()
    // The record's head: Edit and Details on the left, the kind chip on the right (no heading).
    const record = within(more).getByRole('region', { name: 'Task statistics' })
    expect(await within(record).findByRole('group', { name: 'Kind of record' })).toBeTruthy()
    expect(within(record).getByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(within(record).getByRole('button', { name: 'Details' })).toBeTruthy()
    expect(within(record).queryByRole('heading')).toBeNull()
    // The days done are a fact among the others, under the calendar.
    const activity = within(more).getByText('Activity').closest('div')!
    expect(activity.textContent).toBe('Activity3 days')
    expect(within(more).getAllByRole('button', { name: 'Edit' })).toHaveLength(1)
    expect(api.fetchTaskStats).toHaveBeenCalledWith('a', todayYmd())
    localStorage.removeItem('iapp-tasks-view-all')
  })

  test('a card unfolds the same way; Details opens its page', async () => {
    localStorage.removeItem('iapp-tasks-view-all')
    activeOnly([{ ...t('a', todayYmd()), note: 'Before bed' }, t('b', null)])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<AllTasksPage />} />
            <Route path="/tasks/:id" element={<p>The task's page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const card = await screen.findByRole('button', { name: /^A/ })
    expect(card.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(card)
    // Still here, unfolded.
    expect(screen.queryByText("The task's page")).toBeNull()
    expect(card.getAttribute('aria-expanded')).toBe('true')
    const more = screen.getByRole('region', { name: 'A' })
    expect(within(more).getByText('Before bed')).toBeTruthy()
    expect(within(more).getByRole('region', { name: 'Task statistics' })).toBeTruthy()
    expect(within(more).getByRole('region', { name: 'Days done' })).toBeTruthy()
    expect(within(more).getByRole('button', { name: 'Edit' })).toBeTruthy()
    // Each card on its own: B stays folded.
    expect(screen.queryByRole('region', { name: 'B' })).toBeNull()
    fireEvent.click(within(more).getByRole('button', { name: 'Details' }))
    expect(screen.getByText("The task's page")).toBeTruthy()
  })

  test('in the list, the earlier and draft folds are lines too, not cards', async () => {
    localStorage.setItem('iapp-tasks-view-all', '"list"')
    api.fetchTasks.mockImplementation((status: string) =>
      Promise.resolve(
        status === 'paused'
          ? [{ ...t('p', '2026-11-01'), pausedAt: '2026-11-20T08:00:00Z' }]
          : [t('a', todayYmd()), t('old', '2020-01-01')],
      ),
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AllTasksPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Not done/ }))
    fireEvent.click(screen.getByRole('button', { name: /Draft/ }))
    for (const title of ['OLD', 'P']) {
      const line = screen.getByRole('button', { name: new RegExp(`^${title}`) })
      // A list line: inside a sheet (a list), unfolding in place.
      expect(line.closest('ul')).toBeTruthy()
      expect(line.getAttribute('aria-expanded')).toBe('false')
    }
    localStorage.removeItem('iapp-tasks-view-all')
  })
})
