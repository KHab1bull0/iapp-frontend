import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TodayViewPicker } from './TodayViewPicker'

const api = vi.hoisted(() => ({ fetchTaskSettings: vi.fn(), updateTaskSettings: vi.fn() }))
vi.mock('@/modules/tasks/api/taskSettings', async (orig) => ({ ...(await orig<object>()), ...api }))

describe('TodayViewPicker', () => {
  beforeEach(() => {
    localStorage.removeItem('iapp-tasks-today-view-account')
    localStorage.removeItem('iapp-tasks-view-today')
    vi.clearAllMocks()
    api.fetchTaskSettings.mockResolvedValue({ todayView: 'cards' })
    api.updateTaskSettings.mockImplementation(async (s: object) => s)
  })

  test('the six views, each with what it is; the account’s one chosen; a pick is saved', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TodayViewPicker />
      </QueryClientProvider>,
    )
    const group = screen.getByRole('radiogroup', { name: 'Today view' })
    const options = within(group).getAllByRole('radio')
    expect(options.map((o) => o.getAttribute('aria-label'))).toEqual([
      'Cards',
      'List',
      'Timeline',
      'Next up',
      'Rings',
      'Compact',
    ])
    expect(within(group).getByText('The day by the clock, with a “now” line')).toBeTruthy()
    await waitFor(() => expect((options[0] as HTMLInputElement).checked).toBe(true))
    fireEvent.click(within(group).getByRole('radio', { name: 'Rings' }))
    await waitFor(() => expect(api.updateTaskSettings).toHaveBeenCalledWith({ todayView: 'rings' }))
    expect((within(group).getByRole('radio', { name: 'Rings' }) as HTMLInputElement).checked).toBe(true)
  })
})
