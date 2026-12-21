import { useLang } from '@/core/i18n'
import { formatShortDay } from '@/core/lib/format'
import { formatMinutes } from '../lib/sleep'
import { useWellbeingT } from '../i18n'
import s from './OverviewTip.module.scss'

/** A day of the overview chart, as the chart draws it. */
export interface OverviewRow {
  day: string
  sleep: number | null
  sleepMinutes: number
  mood: number | null
  tasks: number
  line: number | null
}

type Key = 'sleep' | 'mood' | 'tasks' | 'line'

interface Props {
  active?: boolean
  label?: string
  payload?: { dataKey?: unknown; value?: unknown; color?: string; payload: OverviewRow }[]
}

/**
 * The overview chart's tooltip in the app's own look, as the other charts':
 * the day, then each series shown, its colour, name and value in its own
 * words (sleep in hours and minutes, mood out of 10, the line's share in %).
 */
export function OverviewTip({ active, label, payload }: Props) {
  const t = useWellbeingT().overview
  const { lang } = useLang()
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const name: Record<Key, string> = { sleep: t.sleep, mood: t.mood, tasks: t.tasks, line: t.line }
  const value = (key: Key) => {
    if (key === 'sleep') return row.sleepMinutes > 0 ? formatMinutes(row.sleepMinutes, lang) : '—'
    if (key === 'mood') return row.mood === null ? '—' : `${row.mood}/10`
    if (key === 'tasks') return String(row.tasks)
    return row.line === null ? '—' : `${row.line}%`
  }
  return (
    <div className={s.tip}>
      <p className={s.title}>{formatShortDay(label ?? row.day)}</p>
      {payload.map((p) => {
        const key = p.dataKey as Key
        return (
          <p key={key} className={s.row}>
            <span className={s.swatch} style={{ background: p.color }} aria-hidden />
            <span className={s.name}>{name[key]}</span>
            <span className={s.value}>{value(key)}</span>
          </p>
        )
      })}
    </div>
  )
}
