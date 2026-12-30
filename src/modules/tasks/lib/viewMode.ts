/** How a tasks page draws its tasks: grouped cards, or plain lines like a sheet of paper. */
export type TaskViewMode = 'cards' | 'list'

/** Where All tasks keeps its choice on this device (Today's view is on the account). */
export const ALL_VIEW = 'iapp-tasks-view-all'

/** The page's view on this device; cards until a list is picked. */
export function loadView(key: string): TaskViewMode {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '"cards"') === 'list' ? 'list' : 'cards'
  } catch {
    return 'cards'
  }
}

export function saveView(key: string, view: TaskViewMode): void {
  try {
    localStorage.setItem(key, JSON.stringify(view))
  } catch {
    // Private mode or full storage: the choice holds for this visit.
  }
}
