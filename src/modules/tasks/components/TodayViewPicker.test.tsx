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
    api.fetchTaskSettings.mockResolvedValue({ todayView: 'timeline' })
    api.updateTaskSettings.mockImplementation(async (s: object) => s)
  })

  test('the seven views, each with what it is; the account’s one chosen; a pick is saved', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TodayViewPicker />
      </QueryClientProvider>,
    )
    const group = screen.getByRole('radiogroup', { name: 'Today view' })
    const options = within(group).getAllByRole('radio')
    expect(options.map((o) => o.getAttribute('aria-label'))).toEqual([
      'Timeline',
      'Between prayers',
      'Rings',
      'Habit grid',
      'Group columns',
      'Week strip',
      'Board',
    ])
    expect(within(group).getByText('The day split by the five prayers, each task in its stretch')).toBeTruthy()
    await waitFor(() => expect((options[0] as HTMLInputElement).checked).toBe(true))
    fireEvent.click(within(group).getByRole('radio', { name: 'Rings' }))
    await waitFor(() => expect(api.updateTaskSettings).toHaveBeenCalledWith({ todayView: 'rings' }))
    expect((within(group).getByRole('radio', { name: 'Rings' }) as HTMLInputElement).checked).toBe(true)
  })
})
