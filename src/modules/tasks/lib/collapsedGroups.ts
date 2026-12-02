/** Where each page keeps its folded groups on this device; each page its own. */
export const TODAY_COLLAPSED = 'iapp-today-collapsed'
export const ALL_COLLAPSED = 'iapp-all-collapsed'

/** A page's groups folded on this device ('none' for the ungrouped part). */
export function loadCollapsed(key: string = TODAY_COLLAPSED): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function saveCollapsed(keys: string[], key: string = TODAY_COLLAPSED): void {
  try {
    localStorage.setItem(key, JSON.stringify(keys))
  } catch {
    // Private mode or full storage: folding still works for this visit.
  }
}
