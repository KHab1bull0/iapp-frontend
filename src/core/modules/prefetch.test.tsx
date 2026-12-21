import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Circle } from 'lucide-react'
import type { ModuleManifest, ModulePage } from './types'
import { prefetchPage, usePrefetchPages } from './prefetch'

const page = (path: string, prefetch?: ModulePage['prefetch']): ModulePage => ({ label: { uz: path, en: path }, path, icon: Circle, prefetch })
const module = (pages: ModulePage[]): ModuleManifest => ({ id: 'm', name: { uz: 'M', en: 'M' }, icon: Circle, basePath: '/m', pages, routes: [] })

afterEach(() => vi.useRealTimers())

describe('prefetching pages', () => {
  test("once the app is idle, every module page's code and data is fetched ahead, once", () => {
    vi.useFakeTimers()
    const a = vi.fn()
    const b = vi.fn()
    const qc = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    const modules = [module([page('/m', a), page('/m/b', b), page('/m/c')])]
    const { rerender } = renderHook(() => usePrefetchPages(modules), { wrapper })
    expect(a).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3000)
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
    expect(a.mock.calls[0][0]).toMatchObject({ qc, today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
    rerender()
    vi.advanceTimersByTime(3000)
    expect(a).toHaveBeenCalledTimes(1)
  })

  test('one page on demand (a pointer on its link); a page without prefetch is fine', () => {
    const a = vi.fn()
    const qc = new QueryClient()
    prefetchPage(page('/m', a), { qc, today: '2026-12-22' })
    prefetchPage(page('/m/c'), { qc, today: '2026-12-22' })
    expect(a).toHaveBeenCalledWith({ qc, today: '2026-12-22' })
  })
})
