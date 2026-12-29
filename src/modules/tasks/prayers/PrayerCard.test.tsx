import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { PrayerTimes } from '@/modules/tasks/api/prayers'
import { PrayerCard } from './PrayerCard'

const api = vi.hoisted(() => ({
  fetchPrayerSettings: vi.fn(),
  fetchPrayerDays: vi.fn(),
  markPrayer: vi.fn(),
  unmarkPrayer: vi.fn(),
}))
vi.mock('@/modules/tasks/api/prayers', async (orig) => ({ ...(await orig<object>()), ...api }))
vi.mock('./clock', () => ({ nowTime: () => '05:42' }))

const DAY = '2026-12-29'
const times = (over: Partial<PrayerTimes> = {}): PrayerTimes => ({
  fajr: null,
  dhuhr: null,
  asr: null,
  maghrib: null,
  isha: null,
  ...over,
})

function renderCard() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PrayerCard today={DAY} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PrayerCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchPrayerSettings.mockResolvedValue({ enabled: true, startedOn: DAY })
    // The server's copy: what was marked stays marked.
    const saved = times({ asr: '15:10' })
    api.fetchPrayerDays.mockImplementation(async () => [{ day: DAY, times: { ...saved } }])
    api.markPrayer.mockImplementation(async (_d: string, p: keyof PrayerTimes, time: string) => {
      saved[p] = time
    })
    api.unmarkPrayer.mockImplementation(async (_d: string, p: keyof PrayerTimes) => {
      saved[p] = null
    })
  })

  test('shows nothing while tracking is off', async () => {
    api.fetchPrayerSettings.mockResolvedValue({ enabled: false, startedOn: null })
    renderCard()
    await waitFor(() => expect(api.fetchPrayerSettings).toHaveBeenCalled())
    expect(screen.queryByRole('region', { name: 'Prayers' })).toBeNull()
  })

  test('the five prayers, a prayed one with its time', async () => {
    renderCard()
    for (const name of ['Fajr', 'Dhuhr', 'Maghrib', 'Isha'])
      expect(await screen.findByRole('button', { name: `${name} — not prayed yet` })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Asr — prayed at 15:10' })).toBeTruthy()
    expect(screen.getByText('15:10')).toBeTruthy()
    expect(screen.getByText('1/5')).toBeTruthy()
  })

  test('a tap marks it prayed at the time of the tap', async () => {
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Fajr — not prayed yet' }))
    await waitFor(() => expect(api.markPrayer).toHaveBeenCalledWith(DAY, 'fajr', '05:42'))
    expect(await screen.findByRole('button', { name: 'Fajr — prayed at 05:42' })).toBeTruthy()
  })

  test('a prayed one opens its time to change it, or to take the mark back', async () => {
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Asr — prayed at 15:10' }))
    const hours = await screen.findByRole('group', { name: 'Hour' })
    expect(within(hours).getByRole('button', { name: '15' }).getAttribute('aria-pressed')).toBe('true')
    // No text field: on a phone no keyboard comes up to push the page.
    expect(document.querySelector('input')).toBeNull()
    fireEvent.click(within(screen.getByRole('group', { name: 'Minute' })).getByRole('button', { name: '30' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.markPrayer).toHaveBeenCalledWith(DAY, 'asr', '15:30'))

    fireEvent.click(await screen.findByRole('button', { name: 'Asr — prayed at 15:30' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Not prayed' }))
    await waitFor(() => expect(api.unmarkPrayer).toHaveBeenCalledWith(DAY, 'asr'))
  })
})
