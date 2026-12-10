import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART } from '@/core/lib/chartColors'
import { CURRENCY, formatAmount } from '@/core/lib/format'
import type { DailySpendPoint } from '@/modules/finance/api/stats'
import { useFinanceT } from '@/modules/finance/i18n'
import { paceVsLast } from '@/modules/finance/lib/pace'
import { MASK } from '@/modules/finance/lib/hiddenMoney'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { TextSkeleton } from '@/modules/finance/components/loading/Loading'
import s from './SpendHero.module.scss'

interface TipProps {
  hidden?: boolean
  active?: boolean
  payload?: { dataKey: string; value: number | null; payload: DailySpendPoint }[]
}

function Tip({ active, payload, hidden }: TipProps) {
  const t = useFinanceT()
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const money = (n: number) => (hidden ? MASK : `${formatAmount(n)} ${CURRENCY}`)
  return (
    <div className={s.tip}>
      <p className={s.tipTitle}>{t.stats.dayLabel(p.day)}</p>
      {p.current !== null && (
        <p style={{ color: CHART.primary }}>
          {t.stats.thisMonth}: {money(p.current)}
        </p>
      )}
      <p className={s.tipMuted}>
        {t.stats.lastMonth}: {money(p.previous)}
      </p>
    </div>
  )
}

/**
 * The dashboard's headline: what this month has cost so far, in big type,
 * and a line of it laid over last month's, so "am I spending faster?" is
 * one glance.
 */
export function SpendHero({
  spent,
  daily,
  title,
  showAmount = true,
  hidden = false,
}: {
  spent: number
  daily: DailySpendPoint[]
  /** Defaults to "Expenses". */
  title?: string
  /** Off where the amount is already shown (the Statistics page's Expenses tile). */
  showAmount?: boolean
  /** Amounts as dots (the page's eye is off). */
  hidden?: boolean
}) {
  const t = useFinanceT()
  const pace = paceVsLast(daily)
  const heading = title ?? t.stats.spent

  return (
    <section className={s.hero} aria-label={heading}>
      <div className={s.label}>{heading}</div>
      {showAmount && (
        <div className={s.amount}>
          {hidden ? MASK : formatAmount(spent)}
          <span className={s.currency}>{CURRENCY}</span>
        </div>
      )}
      {pace && (
        <div className={pace.more ? s.paceUp : s.paceDown}>
          {pace.pct === 0 ? t.stats.sameAsLast : t.stats.vsLast(pace.pct, pace.more)}
        </div>
      )}
      {daily.length > 0 && (
        <>
          <div className={s.chart}>
            <ResponsiveContainer width="100%" height={140}>
              <LineChart data={daily} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 12, fill: 'var(--fg-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={24}
                />
                <YAxis hide domain={[0, 'auto']} />
                <Tooltip content={<Tip hidden={hidden} />} cursor={{ stroke: 'var(--border-strong)' }} />
                <Line
                  dataKey="previous"
                  stroke={CHART.neutral}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line dataKey="current" stroke={CHART.primary} strokeWidth={3} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className={s.legend} aria-hidden>
            <span>
              <span className={s.swatch} style={{ background: CHART.primary }} />
              {t.stats.thisMonth}
            </span>
            <span>
              <span className={s.swatchDashed} />
              {t.stats.lastMonth}
            </span>
          </div>
        </>
      )}
    </section>
  )
}

/** The spending chart before it arrives: its title, the pace line and the chart's own height. */
export function SpendHeroSkeleton({ title }: { title: string }) {
  const t = useFinanceT()
  return (
    <div className={s.hero}>
      <div className={s.label}>{title}</div>
      <div className={s.paceDown}>
        <TextSkeleton width={220} />
      </div>
      <div className={s.chart}>
        <Skeleton height={140} radius="var(--radius-md)" />
      </div>
      <div className={s.legend} aria-hidden>
        <span>
          <span className={s.swatch} style={{ background: CHART.primary }} />
          {t.stats.thisMonth}
        </span>
        <span>
          <span className={s.swatchDashed} />
          {t.stats.lastMonth}
        </span>
      </div>
    </div>
  )
}
