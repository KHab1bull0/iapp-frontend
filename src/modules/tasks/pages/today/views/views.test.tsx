import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { todayYmd } from '@/core/lib/format'
import { habit, task } from '@/modules/tasks/test-data'
import { TimelineView } from './TimelineView'
import { RingsView } from './RingsView'
import { PrayersView } from './PrayersView'
import { HabitsView } from './HabitsView'
import { GroupsView } from './GroupsView'
import { WeekView } from './WeekView'
import { BoardView } from './BoardView'
import { addDaysYmd } from '@/core/lib/format'
import type { DoneItem, TodayViewProps } from './types'
import { pickOption } from '@/test/select'

const tasksApi = vi.hoisted(() => ({
  fetchHabitsWeek: vi.fn(),
  fetchToday: vi.fn(),
  fetchOverallStats: vi.fn(),
  updateTask: vi.fn(),
  // An unfolded card's record.
  fetchTaskStats: vi.fn().mockResolvedValue({ total: 0, firstDoneOn: null, lastDoneOn: null, daily: [] }),
  fetchTaskTrend: vi.fn().mockResolvedValue({ points: [] }),
}))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...tasksApi }))
const prayersApi = vi.hoisted(() => ({ fetchPrayerSettings: vi.fn(), fetchPrayerDays: vi.fn(), markPrayer: vi.fn() }))
vi.mock('@/modules/tasks/api/prayers', async (orig) => ({ ...(await orig<object>()), ...prayersApi }))

const TODAY = todayYmd()
const MAIL = task('mail', { title: 'Mail', dueTime: '09:00' })
const READ = habit('read', { title: 'Read', dueTime: '12:30' })
const WATER = task('water', { title: 'Water' })
const GOALS = task('goals', { title: 'Goals', dueTime: '15:00' })
const RUN = habit('run', { title: 'Run', dueTime: '07:00' })
const done: DoneItem[] = [{ completionId: 'c1', task: RUN }]

function props(over: Partial<TodayViewProps> = {}): TodayViewProps {
  return {
    today: TODAY,
    due: [MAIL, READ, GOALS, WATER],
    done,
    groups: [],
    groupColor: () => null,
    busy: () => false,
    tick: vi.fn(),
    untick: vi.fn(),
    openMeasure: () => null,
    doneMeasure: () => null,
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    ...over,
  }
}

const wrap = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )

const titles = (el: HTMLElement) =>
  within(el)
    .getAllByText(/^(Mail|Read|Goals|Water|Run)$/)
    .map((n) => n.textContent)

beforeEach(() => {
  vi.clearAllMocks()
  prayersApi.fetchPrayerSettings.mockResolvedValue({ enabled: false, startedOn: null })
})

describe('TimelineView', () => {
  test('untimed ones apart; the rest by the clock with the done among them, and a “now” line in place', () => {
    wrap(<TimelineView {...props()} now="10:24" />)
    expect(titles(screen.getByRole('region', { name: 'All day' }))).toEqual(['Water'])
    const line = screen.getByRole('list', { name: 'By the clock' })
    const items = within(line).getAllByRole('listitem')
    expect(items.map((li) => li.textContent?.slice(0, 5))).toEqual(['07:00', '09:00', '10:24', '12:30', '15:00'])
    expect(within(items[2]).getByText('now')).toBeTruthy()
  })
})

describe('RingsView', () => {
  test('rings for tasks and habits (and prayers while tracked); the list filters to habits or one-offs', async () => {
    prayersApi.fetchPrayerSettings.mockResolvedValue({ enabled: true, startedOn: TODAY })
    prayersApi.fetchPrayerDays.mockResolvedValue([
      { day: TODAY, times: { fajr: '05:40', dhuhr: '12:50', asr: null, maghrib: null, isha: null } },
    ])
    wrap(<RingsView {...props()} />)
    expect(screen.getByText('1/5', { selector: '[data-ring="tasks"]' })).toBeTruthy()
    expect(screen.getByText('1/2', { selector: '[data-ring="habits"]' })).toBeTruthy()
    expect(await screen.findByText('2/5', { selector: '[data-ring="prayers"]' })).toBeTruthy()

    fireEvent.click(screen.getByRole('radio', { name: 'Habits' }))
    expect(titles(screen.getByRole('list', { name: 'Tasks' }))).toEqual(['Read', 'Run'])
    fireEvent.click(screen.getByRole('radio', { name: 'One-off' }))
    expect(titles(screen.getByRole('list', { name: 'Tasks' }))).toEqual(['Mail', 'Goals', 'Water'])
  })
})

const TIMES = { fajr: '06:00', sunrise: '07:30', dhuhr: '12:30', asr: '15:30', maghrib: '17:00', isha: '18:30' }

describe('PrayersView', () => {
  test('the day in five stretches, each opened by its prayer; untimed ones in the stretch it is now', () => {
    wrap(<PrayersView {...props()} now="13:00" times={TIMES} />)
    const regions = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    expect(regions).toEqual(['After Fajr', 'After Dhuhr', 'After Asr', 'After Maghrib', 'After Isha'])
    expect(titles(screen.getByRole('region', { name: 'After Fajr' }))).toEqual(['Run', 'Mail'])
    const dhuhr = screen.getByRole('region', { name: 'After Dhuhr' })
    expect(titles(dhuhr)).toEqual(['Read', 'Goals', 'Water'])
    expect(within(dhuhr).getByText('now')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'After Asr' })).getByText('No tasks in this stretch')).toBeTruthy()
  })

  test('a stretch that has passed with all of it done folds to a line', () => {
    const p = props({ due: [READ, GOALS], done: [...done, { completionId: 'c2', task: MAIL }] })
    wrap(<PrayersView {...p} now="13:00" times={TIMES} />)
    const fajr = screen.getByRole('region', { name: 'After Fajr' })
    expect(within(fajr).queryByText('Mail')).toBeNull()
    fireEvent.click(within(fajr).getByRole('button', { name: '2 done' }))
    expect(titles(fajr)).toEqual(['Run', 'Mail'])
  })

  test('while prayers are tracked: a prayed one shows its time, the one it is now can be marked', async () => {
    prayersApi.fetchPrayerSettings.mockResolvedValue({ enabled: true, startedOn: TODAY })
    prayersApi.fetchPrayerDays.mockResolvedValue([
      { day: TODAY, times: { fajr: '06:10', dhuhr: null, asr: null, maghrib: null, isha: null } },
    ])
    prayersApi.markPrayer.mockResolvedValue(undefined)
    wrap(<PrayersView {...props()} now="13:00" times={TIMES} />)
    expect(await screen.findByRole('button', { name: 'Fajr — prayed at 06:10' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Dhuhr — mark' }))
    await waitFor(() => expect(prayersApi.markPrayer).toHaveBeenCalledWith(TODAY, 'dhuhr', expect.stringMatching(/^\d\d:\d\d$/)))
    expect(screen.queryByRole('button', { name: 'Asr — mark' })).toBeNull()
  })
})

describe('HabitsView', () => {
  const back = (new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7
  const MONDAY = addDaysYmd(TODAY, -back)
  const row = (id: string, title: string, today: 'today' | 'done') => ({
    id,
    title,
    groupId: null,
    dueTime: null,
    days: Array.from({ length: 7 }, (_, i) => (i < back ? 'done' : i === back ? today : 'future')),
    done: back + (today === 'done' ? 1 : 0),
  })
  beforeEach(() => {
    tasksApi.fetchHabitsWeek.mockResolvedValue({ weekStart: MONDAY, habits: [row('read', 'Read', 'today'), row('run', 'Run', 'done')] })
  })

  test('each habit’s week in cells; today’s cell ticks it, or takes it back', async () => {
    const p = props()
    wrap(<HabitsView {...p} />)
    const grid = await screen.findByRole('table', { name: 'Habits' })
    expect(within(grid).getAllByRole('columnheader').map((c) => c.textContent)).toContain('Mo')
    const day = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'][back]
    fireEvent.click(within(grid).getByRole('button', { name: `Read, ${day}: today, not done` }))
    expect(p.tick).toHaveBeenCalledWith(READ)
    fireEvent.click(within(grid).getByRole('button', { name: `Run, ${day}: done` }))
    expect(p.untick).toHaveBeenCalledWith(done[0])
  })

  test('the one-offs due today under the grid', async () => {
    wrap(<HabitsView {...props()} />)
    const once = await screen.findByRole('region', { name: 'One-off · today' })
    expect(titles(once)).toEqual(['Mail', 'Goals', 'Water'])
  })
})

describe('GroupsView', () => {
  const groups = [
    { id: 'g1', name: 'Work', color: '#4b8ef0', createdAt: '' },
    { id: 'g2', name: 'Health', color: '#ef6b6b', createdAt: '' },
  ]
  test('a column per group with its progress; the ungrouped ones in their own', () => {
    const p = props({
      groups,
      due: [{ ...MAIL, groupId: 'g1' }, { ...GOALS, groupId: 'g1' }, { ...WATER, groupId: 'g2' }, READ],
      done: [{ completionId: 'c1', task: { ...RUN, groupId: 'g2' } }],
    })
    wrap(<GroupsView {...p} />)
    const work = screen.getByRole('region', { name: 'Work' })
    expect(titles(work)).toEqual(['Mail', 'Goals'])
    expect(within(work).getByText('0/2')).toBeTruthy()
    const health = screen.getByRole('region', { name: 'Health' })
    expect(titles(health)).toEqual(['Water', 'Run'])
    expect(within(health).getByText('1/2')).toBeTruthy()
    expect(titles(screen.getByRole('region', { name: 'No group' }))).toEqual(['Read'])
    expect(screen.getByRole('button', { name: /^Work/ })).toBeTruthy()
  })
})

describe('WeekView', () => {
  beforeEach(() => {
    tasksApi.fetchOverallStats.mockResolvedValue({ total: 3, firstDoneOn: null, lastDoneOn: null, daily: [{ day: TODAY, count: 1 }] })
  })

  test('the week on top, today chosen and its tasks to tick', () => {
    const p = props()
    wrap(<WeekView {...p} />)
    const strip = screen.getByRole('group', { name: 'Days of the week' })
    expect(within(strip).getAllByRole('button')).toHaveLength(7)
    expect(within(strip).getByRole('button', { pressed: true })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Complete Mail' }))
    expect(p.tick).toHaveBeenCalledWith(MAIL)
  })

  test('another day: what was done and what was planned, to look at', async () => {
    const OLD = task('old', { title: 'Old' })
    const PLAN = task('plan', { title: 'Plan' })
    tasksApi.fetchToday.mockResolvedValue({ overdue: [], today: [PLAN], doneToday: [{ completionId: 'x', task: OLD }] })
    wrap(<WeekView {...props()} />)
    const strip = screen.getByRole('group', { name: 'Days of the week' })
    const other = within(strip).getAllByRole('button').find((b) => b.getAttribute('aria-pressed') === 'false')!
    fireEvent.click(other)
    expect(await screen.findByText('Old')).toBeTruthy()
    expect(screen.getByText('Plan')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Complete Plan' })).toBeNull()
    expect(tasksApi.fetchToday).toHaveBeenCalled()
  })
})

describe('BoardView', () => {
  const STARTED = task('started', { title: 'Started', status: 'in_progress' })
  beforeEach(() => {
    tasksApi.updateTask.mockImplementation(async (id: string, input: object) => ({ ...task(id), ...input }))
  })

  test('three columns: to do, in progress, done', () => {
    wrap(<BoardView {...props({ due: [MAIL, STARTED, WATER] })} />)
    expect(titles(screen.getByRole('region', { name: 'To do' }))).toEqual(['Mail', 'Water'])
    expect(within(screen.getByRole('region', { name: 'In progress' })).getByText('Started')).toBeTruthy()
    expect(titles(screen.getByRole('region', { name: 'Done' }))).toEqual(['Run'])
  })

  test('a card’s status is changed in its unfolded part; its tick moves it to Done', async () => {
    const p = props({ due: [MAIL, STARTED] })
    wrap(<BoardView {...p} />)
    fireEvent.click(screen.getByRole('button', { name: /^Mail/ }))
    const more = screen.getByRole('region', { name: 'Mail' })
    pickOption(within(more).getByRole('combobox', { name: 'Status' }), 'In progress')
    await waitFor(() => expect(tasksApi.updateTask).toHaveBeenCalledWith('mail', { status: 'in_progress' }))
    fireEvent.click(screen.getByRole('button', { name: 'Complete Started' }))
    expect(p.tick).toHaveBeenCalledWith(STARTED)
  })
})
