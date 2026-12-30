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
    api.fetchTaskSettings.mockResolvedValue({ todayView: 'timeline' })
    const { result } = renderHook(() => useTodayView(), { wrapper })
    expect(result.current[0]).toBe('rings')
    await waitFor(() => expect(result.current[0]).toBe('timeline'))
    expect(JSON.parse(localStorage.getItem('iapp-tasks-today-view-account')!)).toBe('timeline')
  })

  test('the older per-device cards/list choice seeds it the first time', () => {
    localStorage.setItem('iapp-tasks-view-today', JSON.stringify('list'))
    api.fetchTaskSettings.mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useTodayView(), { wrapper })
    expect(result.current[0]).toBe('list')
  })

  test('a pick shows at once and is saved to the account', async () => {
    api.fetchTaskSettings.mockResolvedValue({ todayView: 'cards' })
    const { result } = renderHook(() => useTodayView(), { wrapper })
    await waitFor(() => expect(api.fetchTaskSettings).toHaveBeenCalled())
    act(() => result.current[1]('focus'))
    await waitFor(() => expect(result.current[0]).toBe('focus'))
    await waitFor(() => expect(api.updateTaskSettings).toHaveBeenCalledWith({ todayView: 'focus' }))
  })
})
