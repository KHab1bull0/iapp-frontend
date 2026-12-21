/** A measured task's numbers as written: 7, 2.5 (no trailing zeros). */
const num = (n: number) => String(Math.round(n * 100) / 100)

/** A done day: "7 / 5 varaq", "7 varaq" without a line, a dash when no amount was kept. */
export function amountLabel(amount: number | null | undefined, target: number | null | undefined, unit: string): string {
  const shown = amount == null ? '—' : num(amount)
  return target == null ? `${shown} ${unit}` : `${shown} / ${num(target)} ${unit}`
}

/** A task not done yet: its red line, "5 varaq"; null without one. */
export function lineLabel(target: number | null | undefined, unit: string): string | null {
  return target == null ? null : `${num(target)} ${unit}`
}
