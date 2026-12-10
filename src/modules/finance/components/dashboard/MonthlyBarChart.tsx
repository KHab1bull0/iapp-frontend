import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import type { MonthPoint } from '@/modules/finance/api/stats'
import { formatAmount, formatAxis, formatMonthShort, CURRENCY } from '@/core/lib/format'
import { useFinanceT } from '@/modules/finance/i18n'
import { CHART } from '@/core/lib/chartColors'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { MASK } from '@/modules/finance/lib/hiddenMoney'
import s from './MonthlyBarChart.module.scss'

// Short enough that the card reads wide rather than tall.
const CHART_HEIGHT = 150

// Recharts renders these into SVG fill attributes, so they have to be literal
// colours rather than var(--success)/var(--danger). Declared once and shared
// with the legend so the two can't drift apart.
const INCOME_COLOR = CHART.income
const EXPENSE_COLOR = CHART.expense

interface TooltipEntry { name: string; value: number; color: string }
interface CustomTooltipProps { active?: boolean; payload?: TooltipEntry[]; label?: string; hidden?: boolean }

function CustomTooltip({ active, payload, label, hidden }: CustomTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className={s.tip}>
      <p className={s.tipTitle}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {hidden ? MASK : `${formatAmount(p.value ?? 0)} ${CURRENCY}`}
        </p>
      ))}
    </div>
  )
}

interface Props {
  data: MonthPoint[]
  /** Amounts hidden: no figures on the axis or in the tooltip, the bars' shapes only. */
  hidden?: boolean
}

export function MonthlyBarChart({ data, hidden = false }: Props) {
  const t = useFinanceT()
  const chartData = data.map((d) => ({ ...d, month: formatMonthShort(d.month) }))
  const hasData = data.some((d) => d.income > 0 || d.expense > 0)

  return (
    <div className={s.card}>
      <div className={s.cardHead}>
        <h2 className={s.h3}>{t.stats.lastSixMonths}</h2>
        <div className={s.barLegend}>
          <span><span className={s.dot} style={{ background: INCOME_COLOR }} />{t.income}</span>
          <span><span className={s.dot} style={{ background: EXPENSE_COLOR }} />{t.expense}</span>
        </div>
      </div>
      {!hasData ? (
        <div className={s.empty}>
          <div className={s.emptyTitle}>{t.stats.noData}</div>
          <div className={s.emptySub}>{t.stats.noDataSub}</div>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <BarChart data={chartData} barCategoryGap="30%" barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 12, fill: 'var(--fg-muted)' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              // Compact notation ("1,2 mln"): full so'm figures overflowed the
              // fixed axis width on phones.
              tickFormatter={hidden ? () => '' : formatAxis}
              tick={{ fontSize: 12, fill: 'var(--fg-muted)' }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip content={<CustomTooltip hidden={hidden} />} cursor={{ fill: 'var(--row-hover)', radius: 4 }} />
            <Bar dataKey="income"  name={t.income}  fill={INCOME_COLOR}  radius={[4, 4, 0, 0]} />
            <Bar dataKey="expense" name={t.expense} fill={EXPENSE_COLOR} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}

// Income and expense heights (% of the plot) for six placeholder months.
const SKELETON_BARS: [number, number][] = [
  [55, 40], [70, 50], [45, 60], [80, 55], [60, 35], [75, 65],
]

/** The six-month card before it arrives: the title and legend, and bars where the chart goes. */
export function MonthlyBarChartSkeleton() {
  const t = useFinanceT()
  return (
    <div className={s.card}>
      <div className={s.cardHead}>
        <h2 className={s.h3}>{t.stats.lastSixMonths}</h2>
        <div className={s.barLegend}>
          <span><span className={s.dot} style={{ background: INCOME_COLOR }} />{t.income}</span>
          <span><span className={s.dot} style={{ background: EXPENSE_COLOR }} />{t.expense}</span>
        </div>
      </div>
      <div className={s.skeletonPlot} style={{ height: CHART_HEIGHT }} aria-hidden>
        {SKELETON_BARS.map(([a, b], i) => (
          <div key={i} className={s.skeletonPair}>
            <Skeleton width={12} height={`${a}%`} radius="4px 4px 0 0" />
            <Skeleton width={12} height={`${b}%`} radius="4px 4px 0 0" />
          </div>
        ))}
      </div>
    </div>
  )
}
