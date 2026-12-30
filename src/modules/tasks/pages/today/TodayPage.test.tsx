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
// The account's view (Tasks → Settings): cards unless a test picks another.
const settings = vi.hoisted(() => ({ view: 'cards' as string }))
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
    settings.view = 'cards'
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
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeTruthy()
    expect(screen.getByText('09:30')).toBeTruthy()
    // Done is a plain group, not folded.
    expect(screen.getByRole('heading', { name: 'Done' })).toBeTruthy()
    expect(screen.getByText('C')).toBeTruthy()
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

  test('tasks with a time come first, earliest at the top', async () => {
    api.fetchToday.mockResolvedValue({
      overdue: [],
      today: [t('u'), t('b', { dueTime: '09:30' }), t('e', { dueTime: '07:00' })],
      doneToday: [],
    })
    renderPage()
    await screen.findByText('U')
    const titles = screen.getAllByRole('button', { name: /^Complete / }).map((b) => b.getAttribute('aria-label'))
    expect(titles).toEqual(['Complete E', 'Complete B', 'Complete U'])
  })

  test('reads Uzbek when Uzbek is chosen', async () => {
    localStorage.setItem('iapp-lang', 'uz')
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Bugun' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Bajarilgan' })).toBeTruthy()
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
    expect(screen.queryByRole('heading', { name: 'Today' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Complete / })).toBeNull()

    resolve({ overdue: [], today: [t('b')], doneToday: [] })
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeTruthy()
    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull())
    expect(screen.queryByText('Loading…')).toBeNull()
  })

  test("the activity rail holds its place while its numbers load", async () => {
    api.fetchOverallStats.mockReturnValue(new Promise(() => {}))
    renderPage()
    await screen.findByRole('heading', { name: 'Today' })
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

  test("a group's tasks sit together, marked by its colour; by time within a group", async () => {
    groupsApi.fetchGroups.mockResolvedValue([
      { id: 'g1', name: 'Work', color: '#93c5fd', createdAt: '' },
      { id: 'g2', name: 'Home', color: '#86efac', createdAt: '' },
    ])
    api.fetchToday.mockResolvedValue({
      overdue: [],
      today: [
        t('u'),
        t('x', { dueTime: '12:00', groupId: 'g2' }),
        t('b', { dueTime: '07:00', groupId: 'g2' }),
        t('e', { dueTime: '09:30', groupId: 'g1' }),
      ],
      doneToday: [],
    })
    renderPage()
    // Groups in their own order, the ungrouped last: E | B, X | U.
    await waitFor(() =>
      expect(
        screen.getAllByRole('button', { name: /^Complete / }).map((b) => b.getAttribute('aria-label')),
      ).toEqual(['Complete E', 'Complete B', 'Complete X', 'Complete U']),
    )
    const btns = screen.getAllByRole('button', { name: /^Complete / })
    // The rows with a colour have --accent set on their wrapper.
    const eWrap = btns[0].closest('[style]')
    const bWrap = btns[1].closest('[style]')
    expect(eWrap?.getAttribute('style')).toContain('--accent: #93c5fd')
    expect(bWrap?.getAttribute('style')).toContain('--accent: #86efac')
    // A task with no group has no style attribute.
    expect(btns[3].closest('[style]')).toBeNull()
  })

  describe('collapsing a group', () => {
    const KEY = 'iapp-today-collapsed'
    beforeEach(() => {
      localStorage.removeItem(KEY)
      groupsApi.fetchGroups.mockResolvedValue([
        { id: 'g1', name: 'Work', color: '#93c5fd', createdAt: '' },
        { id: 'g2', name: 'Home', color: '#86efac', createdAt: '' },
      ])
      api.fetchToday.mockResolvedValue({
        overdue: [],
        today: [t('e', { groupId: 'g1' }), t('b', { groupId: 'g2' }), t('u')],
        doneToday: [],
      })
    })

    test('each group has a header that folds its tasks away and back', async () => {
      renderPage()
      const work = await screen.findByRole('button', { name: /Work/ })
      expect(work.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByRole('button', { name: /No group/ })).toBeTruthy()
      fireEvent.click(work)
      expect(work.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByRole('button', { name: 'Complete E' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Complete B' })).toBeTruthy()
      fireEvent.click(work)
      expect(screen.getByRole('button', { name: 'Complete E' })).toBeTruthy()
    })

    test('a folded group stays folded the next time the page opens', async () => {
      const first = renderPage()
      fireEvent.click(await screen.findByRole('button', { name: /Home/ }))
      expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(['g2'])
      first.unmount()
      renderPage()
      const home = await screen.findByRole('button', { name: /Home/ })
      expect(home.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByRole('button', { name: 'Complete B' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Complete E' })).toBeTruthy()
    })

    test('with no task in a group, the list stays plain', async () => {
      api.fetchToday.mockResolvedValue({ overdue: [], today: [t('u'), t('v')], doneToday: [] })
      renderPage()
      await screen.findByRole('button', { name: 'Complete U' })
      expect(screen.queryByRole('button', { name: /No group/ })).toBeNull()
    })

    test('a broken saved value is ignored', async () => {
      localStorage.setItem(KEY, '{nope')
      renderPage()
      expect((await screen.findByRole('button', { name: /Work/ })).getAttribute('aria-expanded')).toBe('true')
    })
  })

  test('the account’s other views: the timeline, behind the same view button', async () => {
    settings.view = 'timeline'
    api.fetchToday.mockResolvedValue({
      overdue: [],
      today: [t('b', { dueTime: '09:30' }), t('d')],
      doneToday: [],
    })
    renderPage()
    expect(await screen.findByRole('list', { name: 'By the clock' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'All day' })).toBeTruthy()
    // The one button opens every view, whichever is on.
    expect(screen.getByRole('button', { name: 'Today view: Timeline' })).toBeTruthy()
  })

  describe('the list view', () => {
    test('a checklist by status: open ones unchecked, done ones checked; ticking completes', async () => {
      settings.view = 'list'
      groupsApi.fetchGroups.mockResolvedValue([{ id: 'g1', name: 'Work', color: '#93c5fd', createdAt: '' }])
      api.fetchToday.mockResolvedValue({
        overdue: [],
        today: [t('u'), t('w', { groupId: 'g1' })],
        doneToday: [{ completionId: 'c0', task: t('c') }],
      })
      renderPage()
      expect(await screen.findByRole('button', { name: 'Today view: List' })).toBeTruthy()

      const boxes = screen.getAllByRole('checkbox')
      // Grouped ones first (group order), then the rest; done last, checked.
      expect(boxes.map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-checked')])).toEqual([
        ['W', 'false'],
        ['U', 'false'],
        ['C', 'true'],
      ])
      // No group cards in this view.
      expect(screen.queryByRole('button', { name: /Work/ })).toBeNull()

      fireEvent.click(boxes[0])
      await waitFor(() => expect(api.completeTask).toHaveBeenCalledWith('w', todayYmd(), todayYmd()))
      fireEvent.click(screen.getByRole('checkbox', { name: 'C' }))
      await waitFor(() => expect(api.undoCompletion).toHaveBeenCalledWith('c0'))
      settings.view = 'cards'
    })

    test('the earlier days fold is a checklist too, not cards', async () => {
      settings.view = 'list'
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: /Not done/ }))
      // A (from an earlier day) ticks as a box, like the rest of the list.
      expect(await screen.findByRole('checkbox', { name: 'A' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Complete A' })).toBeNull()
      fireEvent.click(screen.getByRole('checkbox', { name: 'A' }))
      await waitFor(() => expect(api.completeTask).toHaveBeenCalled())
      settings.view = 'cards'
    })

        test('switching back to cards shows the cards again', async () => {
      settings.view = 'list'
      renderPage()
      // One button, then the six views in a sheet: picking one closes it.
      fireEvent.click(await screen.findByRole('button', { name: 'Today view: List' }))
      const sheet = await screen.findByRole('dialog', { name: 'Today view' })
      expect(within(sheet).getAllByRole('radio')).toHaveLength(6)
      fireEvent.click(within(sheet).getByRole('radio', { name: 'Cards' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Today view' })).toBeNull())
      expect(await screen.findByRole('button', { name: 'Complete B' })).toBeTruthy()
      await waitFor(() => expect(settingsApi.updateTaskSettings).toHaveBeenCalledWith({ todayView: 'cards' }))
      settings.view = 'cards'
    })
  })

  test("in Today's list, the title unfolds the task; the box still ticks", async () => {
    settings.view = 'list'
    api.fetchToday.mockResolvedValue({
      overdue: [],
      today: [t('b', { note: 'Two pages', dueTime: '09:30' })],
      doneToday: [],
    })
    renderPage()
    const title = await screen.findByRole('button', { name: /^B/ })
    fireEvent.click(title)
    const more = screen.getByRole('region', { name: 'B' })
    expect(within(more).getByText('Two pages')).toBeTruthy()
    expect(within(more).getByRole('button', { name: 'Details' })).toBeTruthy()
    expect(within(more).getByRole('region', { name: 'Days done' })).toBeTruthy()
    expect(api.completeTask).not.toHaveBeenCalled()
    settings.view = 'cards'
  })

  test("Today's cards unfold too: the note, the record, the calendar; the tick still ticks", async () => {
    settings.view = 'cards'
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
