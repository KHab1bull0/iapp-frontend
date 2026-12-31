import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastHost } from '@/core/components/ui/toast'
import { todayYmd } from '@/core/lib/format'
import type { Task } from '@/modules/tasks/api/tasks'
import { TodayPage } from './TodayPage'

const api = vi.hoisted(() => ({
  fetchToday: vi.fn(),
  completeTask: vi.fn(),
  undoCompletion: vi.fn(),
  updateTask: vi.fn(),
  fetchOverallStats: vi.fn(),
  markDay: vi.fn(),
  fetchTaskStats: vi.fn().mockResolvedValue({ total: 0, firstDoneOn: null, lastDoneOn: null, daily: [] }),
  fetchTaskTrend: vi.fn().mockResolvedValue({ points: [] }),
}))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...api }))
// The user's task groups: none, unless a test gives some.
const groupsApi = vi.hoisted(() => ({ fetchGroups: vi.fn().mockResolvedValue([]) }))
vi.mock('@/modules/tasks/api/groups', async (orig) => ({ ...(await orig<object>()), ...groupsApi }))
// The account's view (Tasks → Settings): the timeline unless a test picks another.
const settings = vi.hoisted(() => ({ view: 'timeline' as string }))
const settingsApi = vi.hoisted(() => ({
  fetchTaskSettings: vi.fn(async () => ({ todayView: settings.view })),
  updateTaskSettings: vi.fn(async ({ todayView }: { todayView: string }) => {
    settings.view = todayView
    return { todayView }
  }),
}))
vi.mock('@/modules/tasks/api/taskSettings', async (orig) => ({ ...(await orig<object>()), ...settingsApi }))

const t = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  title: id.toUpperCase(),
  note: null,
  dueDate: todayYmd(),
  dueTime: null,
  remindBefore: 15,
  repeatMode: 'none',
  repeatUnit: null,
  repeatEvery: null,
  repeatWeekdays: null,
  repeatMonthDay: null,
  completedAt: null,
  createdAt: '',
  updatedAt: '',
  isHabit: false, identity: null, cue: null, progress: null, groupId: null,
  ...over,
})

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TodayPage />
        <ToastHost />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('TodayPage', () => {
  beforeEach(() => {
    settings.view = 'timeline'
    localStorage.removeItem('iapp-tasks-today-view-account')
    api.fetchToday.mockResolvedValue({
      overdue: [t('a', { dueDate: '2026-01-01', repeatMode: 'schedule', repeatUnit: 'day', repeatEvery: 1 })],
      today: [t('b', { dueTime: '09:30' })],
      doneToday: [{ completionId: 'c0', task: t('c') }],
    })
    api.completeTask.mockResolvedValue({ task: t('b'), completionId: 'c1' })
    api.undoCompletion.mockResolvedValue(t('b'))
    api.fetchOverallStats.mockResolvedValue({ total: 0, daily: [] })
    groupsApi.fetchGroups.mockResolvedValue([])
  })

  test("shows today and what's done; earlier days folded away at the end, without red", async () => {
    renderPage()
    const clock = await screen.findByRole('list', { name: 'By the clock' })
    expect(within(clock).getAllByText('09:30').length).toBeGreaterThan(0)
    // Done ones stay in their place, ticked.
    expect(within(screen.getByRole('region', { name: 'All day' })).getByText('C')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Overdue' })).toBeNull()
    // Earlier days: last on the page, folded by default.
    const fold = screen.getByRole('button', { name: /Not done/ })
    expect(fold.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('A')).toBeNull()
    fireEvent.click(fold)
    expect(screen.getByText('A')).toBeTruthy()
    expect(screen.getByText('Every day')).toBeTruthy()
    fireEvent.click(fold)
    expect(screen.queryByText('A')).toBeNull()
  })

  test('shows how far through the day you are', async () => {
    renderPage()
    expect(await screen.findByRole('progressbar', { name: '1 of 2 done' })).toBeTruthy()
  })

  test('ticking a task completes it for today, and Undo puts it back', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Complete B' }))
    await waitFor(() => expect(api.completeTask).toHaveBeenCalledWith('b', todayYmd(), todayYmd()))
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(api.undoCompletion).toHaveBeenCalledWith('c1'))
  })

  test('says so when nothing is due', async () => {
    api.fetchToday.mockResolvedValue({ overdue: [], today: [], doneToday: [] })
    renderPage()
    expect(await screen.findByText('Nothing due today')).toBeTruthy()
  })

  test('a task can be ticked only once while the request is in flight', async () => {
    api.completeTask.mockReturnValue(new Promise(() => {}))
    renderPage()
    const tick = (await screen.findByRole('button', { name: 'Complete B' })) as HTMLButtonElement
    fireEvent.click(tick)
    await waitFor(() => expect(tick.disabled).toBe(true))
    fireEvent.click(tick)
    expect(api.completeTask).toHaveBeenCalledTimes(1)
  })

  test('untimed ones on top, the rest down the clock, earliest first', async () => {
    api.fetchToday.mockResolvedValue({
      overdue: [],
      today: [t('u'), t('b', { dueTime: '09:30' }), t('e', { dueTime: '07:00' })],
      doneToday: [],
    })
    renderPage()
    await screen.findByText('U')
    const titles = screen.getAllByRole('button', { name: /^Complete / }).map((b) => b.getAttribute('aria-label'))
    expect(titles).toEqual(['Complete U', 'Complete E', 'Complete B'])
  })

  test('reads Uzbek when Uzbek is chosen', async () => {
    localStorage.setItem('iapp-lang', 'uz')
    renderPage()
    expect(await screen.findByRole('heading', { name: "Vaqt bo'yicha" })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Kun davomida' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Bajarilmagan/ }))
    expect(screen.getByText('Har kuni')).toBeTruthy()
  })

  test('the page in outline while the day loads, then the day in its place', async () => {
    let resolve!: (v: unknown) => void
    api.fetchToday.mockReturnValue(new Promise((r) => (resolve = r)))
    renderPage()
    const busy = screen.getAllByText('Loading…')[0].closest('[aria-busy="true"]')
    expect(busy).toBeTruthy()
    // Shapes, not words: no section headings and no rows until the day is in.
    expect(screen.queryByRole('heading', { name: 'By the clock' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Complete / })).toBeNull()

    resolve({ overdue: [], today: [t('b')], doneToday: [] })
    expect(await screen.findByRole('heading', { name: 'By the clock' })).toBeTruthy()
    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull())
    expect(screen.queryByText('Loading…')).toBeNull()
  })

  test("the activity rail holds its place while its numbers load", async () => {
    api.fetchOverallStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    await screen.findByRole('heading', { name: 'By the clock' })
    const rail = screen.getByRole('region', { name: 'Activity' })
    expect(rail.getAttribute('aria-busy')).toBe('true')
    expect(within(rail).getByText('Loading…')).toBeTruthy()
  })

  test('unticking waits for its request: the done tick is disabled meanwhile', async () => {
    api.undoCompletion.mockReturnValue(new Promise(() => {}))
    renderPage()
    const untick = (await screen.findByRole('button', { name: 'Undo C' })) as HTMLButtonElement
    fireEvent.click(untick)
    await waitFor(() => expect(untick.disabled).toBe(true))
    expect(untick.getAttribute('aria-busy')).toBe('true')
    fireEvent.click(untick)
    expect(api.undoCompletion).toHaveBeenCalledTimes(1)
  })

  test('the view button: the seven views in a sheet; a pick redraws the day and goes to the account', async () => {
    api.fetchToday.mockResolvedValue({ overdue: [], today: [t('b', { dueTime: '09:30' }), t('d')], doneToday: [] })
    renderPage()
    expect(await screen.findByRole('list', { name: 'By the clock' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Today view: Timeline' }))
    const sheet = await screen.findByRole('dialog', { name: 'Today view' })
    expect(within(sheet).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Timeline',
      'Between prayers',
      'Rings',
      'Habit grid',
      'Group columns',
      'Week strip',
      'Board',
    ])
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Rings' }))
    expect(await screen.findByRole('region', { name: "The day's rings" })).toBeTruthy()
    await waitFor(() => expect(settingsApi.updateTaskSettings).toHaveBeenCalledWith({ todayView: 'rings' }))
    expect(screen.getByRole('button', { name: 'Today view: Rings' })).toBeTruthy()
  })

  test('a view since dropped (cards) opens as the timeline', async () => {
    settings.view = 'cards'
    renderPage()
    expect(await screen.findByRole('list', { name: 'By the clock' })).toBeTruthy()
  })

  test("Today's rows unfold: the note, the record, the calendar; the tick still ticks", async () => {
    api.fetchToday.mockResolvedValue({
      overdue: [],
      today: [t('b', { note: 'Two pages' })],
      doneToday: [],
    })
    renderPage()
    const card = await screen.findByRole('button', { name: /^B/ })
    expect(card.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(card)
    expect(card.getAttribute('aria-expanded')).toBe('true')
    const more = screen.getByRole('region', { name: 'B' })
    expect(within(more).getByText('Two pages')).toBeTruthy()
    expect(within(more).getByRole('region', { name: 'Task statistics' })).toBeTruthy()
    expect(within(more).getByRole('region', { name: 'Days done' })).toBeTruthy()
    expect(within(more).getByRole('button', { name: 'Details' })).toBeTruthy()
    expect(api.completeTask).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Complete B' }))
    await waitFor(() => expect(api.completeTask).toHaveBeenCalled())
  })

  describe('a measured task', () => {
    const read = (over: Partial<Task> = {}) => t('r', { unit: 'varaq', target: 5, ...over })

    test('the tick asks how much, says the line, and saves it', async () => {
      api.fetchToday.mockResolvedValue({ overdue: [], today: [read()], doneToday: [] })
      api.completeTask.mockResolvedValue({ task: read(), completionId: 'c1' })
      renderPage()
      expect(await screen.findByText('5 varaq')).toBeTruthy()
      fireEvent.click(await screen.findByRole('button', { name: 'Complete R' }))
      const sheet = await screen.findByRole('dialog')
      expect(within(sheet).getByText('Red line: 5 varaq')).toBeTruthy()
      fireEvent.change(within(sheet).getByLabelText('Amount, varaq'), { target: { value: '7' } })
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(api.completeTask).toHaveBeenCalledWith('r', todayYmd(), todayYmd(), { amount: 7 }))
    })

    test('a done one shows the amount against the line; its tick changes it, or takes it back', async () => {
      api.fetchToday.mockResolvedValue({
        overdue: [],
        today: [],
        doneToday: [{ completionId: 'c1', task: read(), amount: 7, target: 5 }],
      })
      api.markDay.mockResolvedValue(read())
      renderPage()
      expect(await screen.findByText('7 / 5 varaq')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Undo R' }))
      let sheet = await screen.findByRole('dialog')
      const field = within(sheet).getByLabelText('Amount, varaq') as HTMLInputElement
      expect(field.value).toBe('7')
      fireEvent.change(field, { target: { value: '12' } })
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(api.markDay).toHaveBeenCalledWith('r', todayYmd(), todayYmd(), 12))
      expect(api.undoCompletion).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Undo R' }))
      sheet = await screen.findByRole('dialog')
      fireEvent.click(within(sheet).getByRole('button', { name: 'Not done' }))
      await waitFor(() => expect(api.undoCompletion).toHaveBeenCalledWith('c1'))
    })

    test('a task without a unit ticks as before', async () => {
      api.fetchToday.mockResolvedValue({ overdue: [], today: [t('b')], doneToday: [] })
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: 'Complete B' }))
      await waitFor(() => expect(api.completeTask).toHaveBeenCalled())
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})
