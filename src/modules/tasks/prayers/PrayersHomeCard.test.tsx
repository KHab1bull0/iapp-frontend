import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { addDaysYmd, todayYmd } from '@/core/lib/format'
import type { PrayerTimes } from '@/modules/tasks/api/prayers'
import { PrayersHomeCard } from './PrayersHomeCard'

const api = vi.hoisted(() => ({
  fetchPrayerSettings: vi.fn(),
  fetchPrayerDays: vi.fn(),
  fetchPrayerStats: vi.fn(),
  markPrayer: vi.fn(),
  unmarkPrayer: vi.fn(),
}))
vi.mock('@/modules/tasks/api/prayers', async (orig) => ({ ...(await orig<object>()), ...api }))
vi.mock('./clock', () => ({ nowTime: () => '13:05' }))

const TODAY = todayYmd()

function renderCard() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PrayersHomeCard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PrayersHomeCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchPrayerSettings.mockResolvedValue({ enabled: true, startedOn: TODAY })
    const saved: PrayerTimes = { fajr: '05:40', dhuhr: null, asr: null, maghrib: null, isha: null }
    api.fetchPrayerDays.mockImplementation(async () => [{ day: TODAY, times: { ...saved } }])
    api.markPrayer.mockImplementation(async (_d: string, p: keyof PrayerTimes, time: string) => {
      saved[p] = time
    })
    api.fetchPrayerStats.mockResolvedValue({ from: TODAY, prayed: 30, missed: 5, pending: 4, byPrayer: [] })
  })

  test('not on the report while tracking is off', async () => {
    api.fetchPrayerSettings.mockResolvedValue({ enabled: false, startedOn: null })
    renderCard()
    await waitFor(() => expect(api.fetchPrayerSettings).toHaveBeenCalled())
    expect(screen.queryByRole('region', { name: 'Prayers' })).toBeNull()
  })

  test("today's five to tick, how far through them, and the last 7 days", async () => {
    renderCard()
    expect(await screen.findByRole('progressbar', { name: '1 of 5 prayed today' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open prayers' }).getAttribute('href')).toBe('/tasks/prayers')
    expect(await screen.findByText('Last 7 days: 30 prayed · 5 missed')).toBeTruthy()
    expect(api.fetchPrayerStats).toHaveBeenCalledWith(TODAY, addDaysYmd(TODAY, -6))

    fireEvent.click(screen.getByRole('button', { name: 'Dhuhr — not prayed yet' }))
    await waitFor(() => expect(api.markPrayer).toHaveBeenCalledWith(TODAY, 'dhuhr', '13:05'))
    expect(await screen.findByRole('progressbar', { name: '2 of 5 prayed today' })).toBeTruthy()
  })
})
