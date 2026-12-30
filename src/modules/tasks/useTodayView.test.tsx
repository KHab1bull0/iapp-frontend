import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useTodayView } from './useTodayView'

const api = vi.hoisted(() => ({ fetchTaskSettings: vi.fn(), updateTaskSettings: vi.fn() }))
vi.mock('@/modules/tasks/api/taskSettings', async (orig) => ({ ...(await orig<object>()), ...api }))

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

describe('useTodayView', () => {
  beforeEach(() => {
    localStorage.removeItem('iapp-tasks-today-view-account')
    localStorage.removeItem('iapp-tasks-view-today')
    vi.clearAllMocks()
    api.updateTaskSettings.mockImplementation(async (s: object) => s)
  })

  test("opens in this device's last copy, then takes the account's", async () => {
    localStorage.setItem('iapp-tasks-today-view-account', JSON.stringify('rings'))
    api.fetchTaskSettings.mockResolvedValue({ todayView: 'week' })
    const { result } = renderHook(() => useTodayView(), { wrapper })
    expect(result.current[0]).toBe('rings')
    await waitFor(() => expect(result.current[0]).toBe('week'))
    expect(JSON.parse(localStorage.getItem('iapp-tasks-today-view-account')!)).toBe('week')
  })

  test('nothing kept on this device yet: the timeline, until the account answers', () => {
    api.fetchTaskSettings.mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useTodayView(), { wrapper })
    expect(result.current[0]).toBe('timeline')
  })

  test('a pick shows at once and is saved to the account', async () => {
    api.fetchTaskSettings.mockResolvedValue({ todayView: 'timeline' })
    const { result } = renderHook(() => useTodayView(), { wrapper })
    await waitFor(() => expect(api.fetchTaskSettings).toHaveBeenCalled())
    act(() => result.current[1]('habits'))
    await waitFor(() => expect(result.current[0]).toBe('habits'))
    await waitFor(() => expect(api.updateTaskSettings).toHaveBeenCalledWith({ todayView: 'habits' }))
  })
})
