/**
 * The app's text size, set with a slider (70–140%) in Settings → Preferences and kept
 * on this device. Every size token in index.css is multiplied by
 * --fs-scale, so all text on every page follows; layout sizes (controls,
 * gaps) stay as they are. index.html sets it before the first paint, so
 * nothing jumps on load.
 */
export const MIN_SCALE = 0.7
export const MAX_SCALE = 1.4
export const STEP = 0.05

const KEY = 'iapp-text-size'

/** The named sizes of the first version, kept so a choice made then still reads. */
const NAMED: Record<string, number> = { small: 0.9, medium: 1, large: 1.12, xlarge: 1.25 }

/** Within bounds, to two decimals (so 1.15 stays 1.15, not 1.1500000000000001). */
const clamp = (n: number) => Math.round(Math.min(MAX_SCALE, Math.max(MIN_SCALE, n)) * 100) / 100

export function storedTextScale(): number {
  try {
    const v = localStorage.getItem(KEY)
    if (v === null) return 1
    if (v in NAMED) return NAMED[v]
    const n = Number(v)
    return Number.isFinite(n) && v.trim() !== '' ? clamp(n) : 1
  } catch {
    return 1
  }
}

function apply(scale: number): void {
  document.documentElement.style.setProperty('--fs-scale', String(scale))
}

/** Moved on the slider: on screen at once and kept for next time. */
export function setTextScale(scale: number): number {
  const s = clamp(scale)
  apply(s)
  try {
    localStorage.setItem(KEY, String(s))
  } catch {
    // Private mode or full storage: the size holds for this visit.
  }
  return s
}

/** On start (and in tests): whatever is kept, 100% when nothing (or nonsense) is. */
export function applyStoredTextSize(): void {
  apply(storedTextScale())
}
