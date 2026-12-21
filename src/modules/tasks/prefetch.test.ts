import { describe, expect, test, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { tasksKeys } from './api/tasks'
import { prefetchAll, prefetchToday } from './prefetch'

const api = vi.hoisted(() => ({
  fetchToday: vi.fn().mockResolvedValue({ overdue: [], today: [], doneToday: [] }),
  fetchTasks: vi.fn().mockResolvedValue([]),
}))
vi.mock('./api/tasks', async (orig) => ({ ...(await orig<object>()), ...api }))
vi.mock('./api/groups', async (orig) => ({ ...(await orig<object>()), fetchGroups: vi.fn().mockResolvedValue([]) }))

describe('tasks prefetch', () => {
  test("Today's day and the active and draft lists land in the cache under the pages' own keys", async () => {
    const qc = new QueryClient()
    prefetchToday({ qc, today: '2026-12-22' })
    prefetchAll({ qc, today: '2026-12-22' })
    await vi.waitFor(() => expect(qc.getQueryData(tasksKeys.today('2026-12-22'))).toBeTruthy())
    await vi.waitFor(() => expect(qc.getQueryData(tasksKeys.list('active', '2026-12-22'))).toEqual([]))
    expect(qc.getQueryData(tasksKeys.list('paused', '2026-12-22'))).toEqual([])
    expect(api.fetchToday).toHaveBeenCalledWith('2026-12-22')
  })
})
