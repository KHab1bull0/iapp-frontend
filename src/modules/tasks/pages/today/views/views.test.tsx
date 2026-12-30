import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { todayYmd } from '@/core/lib/format'
import type { Task } from '@/modules/tasks/api/tasks'
import { habit, task } from '@/modules/tasks/test-data'
import { TimelineView } from './TimelineView'
import { FocusView } from './FocusView'
import { RingsView } from './RingsView'
import { CompactView } from './CompactView'
import type { DoneItem, TodayViewProps } from './types'

const tasksApi = vi.hoisted(() => ({ fetchTasks: vi.fn(), createTask: vi.fn(), updateTask: vi.fn() }))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...tasksApi }))
const prayersApi = vi.hoisted(() => ({ fetchPrayerSettings: vi.fn(), fetchPrayerDays: vi.fn() }))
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

describe('FocusView', () => {
  test('the first one up, big, with Done; the others queue below', () => {
    const p = props()
    wrap(<FocusView {...p} />)
    const next = screen.getByRole('region', { name: 'Next' })
    expect(within(next).getByRole('heading', { name: 'Mail' })).toBeTruthy()
    fireEvent.click(within(next).getByRole('button', { name: 'Done' }))
    expect(p.tick).toHaveBeenCalledWith(MAIL)
    expect(titles(screen.getByRole('region', { name: 'Up next' }))).toEqual(['Read', 'Goals', 'Water'])
  })

  test('“Pick another” brings the next one up; the done ones unfold on a tap', () => {
    wrap(<FocusView {...props()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pick another' }))
    expect(within(screen.getByRole('region', { name: 'Next' })).getByRole('heading', { name: 'Read' })).toBeTruthy()
    expect(screen.queryByText('Run')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '1 done' }))
    expect(screen.getByText('Run')).toBeTruthy()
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

describe('CompactView', () => {
  const NOTE: Task = task('note', { title: 'Renew insurance', dueDate: null })
  beforeEach(() => {
    tasksApi.fetchTasks.mockResolvedValue([MAIL, NOTE])
    tasksApi.createTask.mockResolvedValue(task('new', { title: 'Call mum' }))
    tasksApi.updateTask.mockResolvedValue({ ...NOTE, dueDate: TODAY })
  })

  test('a dense checklist; the undated ones get a day in a tap', async () => {
    const p = props()
    wrap(<CompactView {...p} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mail' }))
    expect(p.tick).toHaveBeenCalledWith(MAIL)
    const undated = await screen.findByRole('region', { name: 'No date' })
    expect(within(undated).getByText('Renew insurance')).toBeTruthy()
    fireEvent.click(within(undated).getByRole('button', { name: 'Today: Renew insurance' }))
    await waitFor(() => expect(tasksApi.updateTask).toHaveBeenCalledWith('note', { dueDate: TODAY }))
  })

  test('the quick-add line adds a task for today', async () => {
    wrap(<CompactView {...props()} />)
    fireEvent.change(screen.getByLabelText('New task'), { target: { value: 'Call mum' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() =>
      expect(tasksApi.createTask).toHaveBeenCalledWith({ title: 'Call mum', dueDate: TODAY, repeatMode: 'none' }),
    )
    expect((screen.getByLabelText('New task') as HTMLInputElement).value).toBe('')
  })
})
