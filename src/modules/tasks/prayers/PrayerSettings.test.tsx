import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { todayYmd } from '@/core/lib/format'
import { PrayerSettingsSection } from './PrayerSettings'

const api = vi.hoisted(() => ({ fetchPrayerSettings: vi.fn(), setPrayerTracking: vi.fn() }))
vi.mock('@/modules/tasks/api/prayers', async (orig) => ({ ...(await orig<object>()), ...api }))

const renderIt = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PrayerSettingsSection />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('PrayerSettingsSection', () => {
  beforeEach(() => vi.clearAllMocks())

  test('off by default; the switch turns tracking on, from today', async () => {
    // The server's copy, so the refetch after the change sees it.
    let saved = { enabled: false, startedOn: null as string | null }
    api.fetchPrayerSettings.mockImplementation(async () => saved)
    api.setPrayerTracking.mockImplementation(async (enabled: boolean, today: string) => {
      saved = { enabled, startedOn: today }
      return saved
    })
    renderIt()
    const sw = await screen.findByRole('switch', { name: 'Track prayers' })
    // Disabled until the setting has loaded.
    await waitFor(() => expect((sw as HTMLButtonElement).disabled).toBe(false))
    expect(sw.getAttribute('aria-checked')).toBe('false')
    expect(screen.queryByRole('link', { name: 'Open statistics' })).toBeNull()
    fireEvent.click(sw)
    await waitFor(() => expect(api.setPrayerTracking).toHaveBeenCalledWith(true, todayYmd()))
    expect(await screen.findByRole('link', { name: 'Open statistics' })).toBeTruthy()
  })

  test('on: the switch turns it off', async () => {
    api.fetchPrayerSettings.mockResolvedValue({ enabled: true, startedOn: '2026-12-01' })
    api.setPrayerTracking.mockResolvedValue({ enabled: false, startedOn: '2026-12-01' })
    renderIt()
    const sw = await screen.findByRole('switch', { name: 'Track prayers' })
    await waitFor(() => expect(sw.getAttribute('aria-checked')).toBe('true'))
    fireEvent.click(sw)
    await waitFor(() => expect(api.setPrayerTracking).toHaveBeenCalledWith(false, todayYmd()))
  })
})
