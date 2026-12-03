/**
 * The app's text size, set in Settings → Preferences and kept on this
 * device. Every size token in index.css is multiplied by --fs-scale, so all
 * text on every page follows; layout sizes (controls, gaps) stay as they are.
 * index.html sets it before the first paint, so nothing jumps on load.
 */
export const TEXT_SIZES = ['small', 'medium', 'large', 'xlarge'] as const
export type TextSize = (typeof TEXT_SIZES)[number]

export const TEXT_SCALE: Record<TextSize, number> = {
  small: 0.9,
  medium: 1,
  large: 1.12,
  xlarge: 1.25,
}

const KEY = 'iapp-text-size'

export function storedTextSize(): TextSize {
  try {
    const v = localStorage.getItem(KEY)
    return (TEXT_SIZES as readonly string[]).includes(v ?? '') ? (v as TextSize) : 'medium'
  } catch {
    return 'medium'
  }
}

function apply(size: TextSize): void {
  document.documentElement.style.setProperty('--fs-scale', String(TEXT_SCALE[size]))
}

/** Picked in Preferences: on screen at once and kept for next time. */
export function setTextSize(size: TextSize): void {
  apply(size)
  try {
    localStorage.setItem(KEY, size)
  } catch {
    // Private mode or full storage: the size holds for this visit.
  }
}

/** On start (and in tests): whatever is kept, Medium when nothing (or nonsense) is. */
export function applyStoredTextSize(): void {
  apply(storedTextSize())
}
