import { useEffect, useRef } from 'react'
import { Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { formatMonthShort } from '@/core/lib/format'
import type { TrendPoint } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './TaskStats.module.scss'

/** A month in view and three days of air on each side: 36 days across the card. */
const DAYS_IN_VIEW = 36
const EDGE_DAYS = 3

/** `day` moved by `n` days (YYYY-MM-DD). */
function shift(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * The task's running score as a line: up a step each day done, down a step
 * each day due and missed, flat otherwise; straight segments, sharp corners.
 * The whole year is drawn, a month to the card's width, scrolled to today.
 */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const t = useTasksT()
  const scroller = useRef<HTMLDivElement>(null)
  const now = points.at(-1)?.value ?? 0

  // Open on today, at the right end.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [points.length])

  // Three empty days before the first and after today, so the line keeps off the edges.
  const first = points[0]?.day
  const last = points.at(-1)?.day
  const padded: { day: string; value: number | null }[] =
    first && last
      ? [
          ...Array.from({ length: EDGE_DAYS }, (_, i) => ({ day: shift(first, i - EDGE_DAYS), value: null })),
          ...points,
          ...Array.from({ length: EDGE_DAYS }, (_, i) => ({ day: shift(last, i + 1), value: null })),
        ]
      : []

  // A tick on the first of each month; a fainter line every five days between.
  const monthStarts = padded.filter((p) => p.day.endsWith('-01')).map((p) => p.day)
  const fives = padded.filter((p) => ['05', '10', '15', '20', '25'].includes(p.day.slice(8))).map((p) => p.day)
  const widthPct = Math.max(100, (padded.length / DAYS_IN_VIEW) * 100)

  return (
    <div className={s.trend} role="img" aria-label={t.stats.trendLabel(now)}>
      <div ref={scroller} className={s.trendScroll}>
        <div className={s.trendInner} style={{ width: `${widthPct}%` }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={padded} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="day"
                ticks={monthStarts}
                tickFormatter={(d: string) => formatMonthShort(d.slice(0, 7))}
                tickLine={false}
                axisLine={false}
                interval={0}
                // Just the month names under the line: no room kept beyond them.
                height={16}
                tickMargin={2}
                tick={{ fontSize: 10, fill: 'var(--fg-muted)' }}
              />
              <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
              {/* Every five days a faint dashed line; where each month begins, a quiet solid one. */}
              {fives.map((d) => (
                <ReferenceLine key={d} x={d} stroke="var(--border)" strokeOpacity={0.6} strokeDasharray="2 3" />
              ))}
              {monthStarts.map((d) => (
                <ReferenceLine key={d} x={d} stroke="var(--border-strong)" strokeWidth={1} />
              ))}
              <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
              <Line
                type="linear"
                dataKey="value"
                stroke="var(--primary)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
