import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { addDaysYmd, todayYmd } from '@/core/lib/format'
import type { PrayerDay, PrayerStats, PrayerTimes } from '@/modules/tasks/api/prayers'
import { PrayersPage } from './PrayersPage'

const api = vi.hoisted(() => ({
  fetchPrayerSettings: vi.fn(),
  setPrayerTracking: vi.fn(),
  fetchPrayerDays: vi.fn(),
  fetchPrayerStats: vi.fn(),
  markPrayer: vi.fn(),
  unmarkPrayer: vi.fn(),
}))
vi.mock('@/modules/tasks/api/prayers', async (orig) => ({ ...(await orig<object>()), ...api }))

const TODAY = todayYmd()
const YESTERDAY = addDaysYmd(TODAY, -1)
const none: PrayerTimes = { fajr: null, dhuhr: null, asr: null, maghrib: null, isha: null }
const STATS: PrayerStats = {
  from: YESTERDAY,
  prayed: 6,
  missed: 2,
  pending: 2,
  byPrayer: [
    { prayer: 'fajr', prayed: 1, missed: 1 },
    { prayer: 'dhuhr', prayed: 2, missed: 0 },
    { prayer: 'asr', prayed: 1, missed: 1 },
    { prayer: 'maghrib', prayed: 1, missed: 0 },
    { prayer: 'isha', prayed: 1, missed: 0 },
  ],
}

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PrayersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PrayersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchPrayerSettings.mockResolvedValue({ enabled: true, startedOn: YESTERDAY })
    api.fetchPrayerStats.mockResolvedValue(STATS)
    api.fetchPrayerDays.mockImplementation(
      async (): Promise<PrayerDay[]> => [
        { day: YESTERDAY, times: { ...none, dhuhr: '12:40', maghrib: '17:05', isha: '19:30' } },
        { day: TODAY, times: { ...none, dhuhr: '12:50' } },
      ],
    )
    api.markPrayer.mockResolvedValue(undefined)
  })

  test('totals, and each prayer prayed and missed', async () => {
    renderPage()
    const by = await screen.findByRole('region', { name: 'By prayer' })
    expect(within(by).getByLabelText('Fajr: 1 prayed, 1 missed')).toBeTruthy()
    expect(within(by).getByLabelText('Dhuhr: 2 prayed, 0 missed')).toBeTruthy()
    expect(screen.getByText('Prayed').parentElement?.parentElement?.textContent).toContain('6')
    expect(screen.getByText('Missed').parentElement?.parentElement?.textContent).toContain('2')
  })

  test('7 days by default; 30 days and all ask from their own start', async () => {
    renderPage()
    await screen.findByRole('region', { name: 'By prayer' })
    expect(api.fetchPrayerStats).toHaveBeenLastCalledWith(TODAY, addDaysYmd(TODAY, -6))
    fireEvent.click(screen.getByRole('radio', { name: '30 days' }))
    await waitFor(() => expect(api.fetchPrayerStats).toHaveBeenLastCalledWith(TODAY, addDaysYmd(TODAY, -29)))
    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
    await waitFor(() => expect(api.fetchPrayerStats).toHaveBeenLastCalledWith(TODAY, null))
  })

  test('the days, newest first; a missed one can be marked afterwards at a time', async () => {
    renderPage()
    const days = await screen.findByRole('region', { name: 'Days' })
    const missed = await within(days).findByRole('button', { name: 'Fajr — missed' })
    expect(within(days).getAllByRole('button', { name: /Dhuhr — prayed at/ })[0].getAttribute('aria-label')).toBe(
      'Dhuhr — prayed at 12:50',
    )
    fireEvent.click(missed)
    fireEvent.click(within(await screen.findByRole('group', { name: 'Hour' })).getByRole('button', { name: '06' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Minute' })).getByRole('button', { name: '10' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.markPrayer).toHaveBeenCalledWith(YESTERDAY, 'fajr', '06:10'))
  })

  test('while off, says so and turns it on', async () => {
    api.fetchPrayerSettings.mockResolvedValue({ enabled: false, startedOn: null })
    api.setPrayerTracking.mockResolvedValue({ enabled: true, startedOn: TODAY })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }))
    await waitFor(() => expect(api.setPrayerTracking).toHaveBeenCalledWith(true, TODAY))
  })
})
