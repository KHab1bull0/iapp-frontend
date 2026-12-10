import { useSyncExternalStore } from 'react'

/** The places that show money, each with its own eye. */
export type MoneyPage = 'home' | 'stats' | 'transactions'

const PAGES: MoneyPage[] = ['home', 'stats', 'transactions']
const DEFAULT_KEY = 'iapp-money-hidden'
const pageKey = (page: MoneyPage) => `iapp-money-hidden-${page}`

/** What stands in for a hidden amount. */
export const MASK = '•••••'

function read(key: string): boolean | null {
  try {
    const v = localStorage.getItem(key)
    return v === 'true' ? true : v === 'false' ? false : null
  } catch {
    return null
  }
}

function write(key: string, value: boolean | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, String(value))
  } catch {
    // Private mode or full storage: it holds for this visit only.
  }
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** The setting: whether amounts start hidden. Off unless set. */
export function moneyHiddenDefault(): boolean {
  return read(DEFAULT_KEY) ?? false
}

/** A page's own choice (its eye), else the setting. */
export function isMoneyHidden(page: MoneyPage): boolean {
  return read(pageKey(page)) ?? moneyHiddenDefault()
}

/** Sets the default and drops every page's own choice, so it applies everywhere again. */
export function setMoneyHiddenDefault(hidden: boolean): void {
  write(DEFAULT_KEY, hidden)
  for (const page of PAGES) write(pageKey(page), null)
  emit()
}

/**
 * Whether a page's amounts are hidden, and its eye: each page keeps its own
 * on this device (localStorage); until it is used, the setting decides.
 */
export function useMoneyHidden(page: MoneyPage): [boolean, () => void] {
  const hidden = useSyncExternalStore(subscribe, () => isMoneyHidden(page))
  const toggle = () => {
    write(pageKey(page), !isMoneyHidden(page))
    emit()
  }
  return [hidden, toggle]
}

/** The setting, for the settings page. */
export function useMoneyHiddenDefault(): [boolean, (hidden: boolean) => void] {
  return [useSyncExternalStore(subscribe, moneyHiddenDefault), setMoneyHiddenDefault]
}
