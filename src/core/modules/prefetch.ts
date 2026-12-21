import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useToday } from '@/core/hooks/useToday'
import type { ModuleManifest, ModulePage, PrefetchContext } from './types'

/** Waits at most this long for the browser to be idle. */
const IDLE_TIMEOUT = 2000

/** One page's code and data, ahead of a visit. A failed fetch is left to the page's own. */
export function prefetchPage(page: ModulePage, ctx: PrefetchContext): void {
  try {
    page.prefetch?.(ctx)
  } catch {
    // Prefetching is a head start, never a reason to fail.
  }
}

/** A page's prefetch bound to this app's cache and day: for a link's pointer. */
export function usePagePrefetcher(): (page: ModulePage | undefined) => void {
  const qc = useQueryClient()
  const today = useToday()
  return (page) => {
    if (page) prefetchPage(page, { qc, today })
  }
}

/**
 * Once the app has drawn its first page and the browser is idle, every
 * module page's code and first data are fetched ahead, once per day: a first
 * visit to a page then opens whole, as a second one does, instead of empty
 * and then jumping when its data arrives.
 */
export function usePrefetchPages(modules: ModuleManifest[]): void {
  const qc = useQueryClient()
  const today = useToday()
  useEffect(() => {
    const run = () => {
      for (const m of modules) for (const page of m.pages) prefetchPage(page, { qc, today })
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(run, IDLE_TIMEOUT)
    return () => window.clearTimeout(id)
  }, [modules, qc, today])
}
