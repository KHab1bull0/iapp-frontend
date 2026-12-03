import { useEffect, useRef } from 'react'
import { Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { formatMonthShort } from '@/core/lib/format'
import type { TrendPoint } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './TaskStats.module.scss'

/** About a month of days fills the card; the rest of the year scrolls sideways. */
const DAYS_IN_VIEW = 30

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

  // A tick on the first of each month.
  const monthStarts = points.filter((p) => p.day.endsWith('-01')).map((p) => p.day)
  const widthPct = Math.max(100, (points.length / DAYS_IN_VIEW) * 100)

  return (
    <div className={s.trend} role="img" aria-label={t.stats.trendLabel(now)}>
      <div ref={scroller} className={s.trendScroll}>
        <div className={s.trendInner} style={{ width: `${widthPct}%` }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <XAxis
                dataKey="day"
                ticks={monthStarts}
                tickFormatter={(d: string) => formatMonthShort(d.slice(0, 7))}
                tickLine={false}
                axisLine={false}
                interval={0}
                tick={{ fontSize: 11, fill: 'var(--fg-muted)' }}
              />
              <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
              {/* Where each month begins: a quiet vertical line. */}
              {monthStarts.map((d) => (
                <ReferenceLine key={d} x={d} stroke="var(--border)" strokeWidth={1} />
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
