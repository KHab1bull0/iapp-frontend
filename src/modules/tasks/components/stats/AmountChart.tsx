import { Bar, ComposedChart, Line, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import type { StatsDay } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './TaskStats.module.scss'

/** A month and a bit, as the trend shows. */
const DAYS_IN_VIEW = 36

/**
 * A measured task's days: a bar for each day's amount, and the red line as
 * it was on each day (a step where it changed), so a day over or under it
 * reads at a glance. Nothing is coloured for being under: it is a reference.
 */
export function AmountChart({ days, unit }: { days: StatsDay[]; unit: string }) {
  const t = useTasksT()
  const data = days.slice(-DAYS_IN_VIEW).map((d) => ({ day: d.day, amount: d.amount ?? null, target: d.target ?? null }))
  return (
    <div className={s.trend} role="img" aria-label={t.stats.amountLabel(unit)}>
      <div className={s.trendInner}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
            <XAxis dataKey="day" hide />
            <YAxis hide domain={[0, 'auto']} />
            <Bar dataKey="amount" fill="var(--primary)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Line
              type="stepAfter"
              dataKey="target"
              stroke="var(--danger)"
              strokeWidth={1.5}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
