import { afterEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { todayYmd } from '@/core/lib/format'
import type { Day } from './api/wellbeing'
import { WellbeingHomeCard } from './WellbeingHomeCard'

const api = vi.hoisted(() => ({ fetchDays: vi.fn() }))
vi.mock('./api/wellbeing', async (orig) => ({ ...(await orig<object>()), ...api }))

const day = (over: Partial<Day> = {}): Day => ({ day: todayYmd(), sleeps: [], sleepMinutes: 0, mood: null, ...over })
const slept = { id: 's1', day: todayYmd(), start: `${todayYmd()}T00:10`, end: `${todayYmd()}T08:00`, wakings: 0, awakeMinutes: 0, minutes: 470 }
const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <WellbeingHomeCard />
      </MemoryRouter>
    </QueryClientProvider>,
  )

afterEach(() => vi.useRealTimers())

describe('WellbeingHomeCard', () => {
  test('in the morning, no sleep yet: it asks, and the button opens the sleep form', async () => {
    api.fetchDays.mockResolvedValue([day()])
    renderCard()
    expect(await screen.findByText('How did you sleep?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Add your sleep' }))
    expect(await screen.findByRole('dialog', { name: 'Sleep' })).toBeTruthy()
  })

  test('in the evening with the sleep in, it asks for the mood', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${todayYmd()}T20:00:00`))
    api.fetchDays.mockResolvedValue([day({ sleeps: [slept], sleepMinutes: 470 })])
    renderCard()
    expect(await screen.findByText('How was the day?')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rate the day' })).toBeTruthy()
  })

  test('both given: the sleep and the mood in one line', async () => {
    api.fetchDays.mockResolvedValue([day({ sleeps: [slept], sleepMinutes: 470, mood: { score: 8, note: null } })])
    renderCard()
    expect(await screen.findByText('7 h 50 m')).toBeTruthy()
    expect(screen.getByText('8/10')).toBeTruthy()
  })
})
