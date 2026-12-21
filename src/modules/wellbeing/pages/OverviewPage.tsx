import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import { useQuery } from '@tanstack/react-query'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DateField } from '@/core/components/ui/DateField'
import { useToday } from '@/core/hooks/useToday'
import { useLang } from '@/core/i18n'
import { fetchOverview, wellbeingKeys } from '../api/wellbeing'
import { bySleep, dayTick, nextNight } from '../lib/insights'
import { OverviewTip, type OverviewRow } from '../components/OverviewTip'
import { addDays, formatMinutes } from '../lib/sleep'
import { useWellbeingT } from '../i18n'
import { OVERVIEW_DAYS } from '../lib/ranges'
import s from './OverviewPage.module.scss'

const PERIODS = [14, 30, 90] as const
type Period = (typeof PERIODS)[number] | 'custom'
/** Days across the card; more scroll sideways, as the task trend does. */
const DAYS_IN_VIEW = 10
/** The longest range of one's own: a year, as the server allows. */
const MAX_DAYS = 366
type Series = 'sleep' | 'mood' | 'tasks' | 'line'
// Literal colours: recharts paints them into SVG attributes.
const COLORS: Record<Series, string> = { sleep: '#60a5fa', mood: '#f59e0b', tasks: '#16a34a', line: '#ef4444' }

/**
 * Umumiy: sleep, mood and the tasks done on one chart, day by day, and under
 * it the plain answers the user asked for: how the mood and the doing went
 * by the night slept, and how one slept after a good or a bad day.
 */
export function OverviewPage() {
  const t = useWellbeingT()
  const o = t.overview
  const { lang } = useLang()
  const today = useToday()
  // A set number of days, or a range of one's own (the last week to start with).
  const [period, setPeriod] = useState<Period>(OVERVIEW_DAYS)
  const [range, setRange] = useState(() => ({ from: addDays(today, -6), to: today }))
  const [shown, setShown] = useState<Record<Series, boolean>>({ sleep: true, mood: true, tasks: true, line: true })
  const from = period === 'custom' ? range.from : addDays(today, -(period - 1))
  const to = period === 'custom' ? range.to : today
  const { data = [] } = useQuery({
    queryKey: wellbeingKeys.overview(from, to),
    queryFn: () => fetchOverview(from, to),
  })

  const chart: OverviewRow[] = data.map((d) => ({
    day: d.day,
    sleep: d.sleepMinutes > 0 ? Math.round((d.sleepMinutes / 60) * 10) / 10 : null,
    sleepMinutes: d.sleepMinutes,
    mood: d.mood,
    tasks: d.tasksDone,
    line: d.linePercent,
  }))
  const buckets = bySleep(data)
  const night = nextNight(data)
  const num = (n: number | null) => (n === null ? '—' : String(n))
  const after = (v: { nights: number; minutes: number | null }) =>
    v.minutes === null ? '—' : `${formatMinutes(v.minutes, lang)} · ${o.nights(v.nights)}`
  const label: Record<Series, string> = { sleep: o.sleep, mood: o.mood, tasks: o.tasks, line: o.line }
  // Thin pale bars behind, bold lines with a dot a day, so each reads on its own.
  const dots = { r: 3, strokeWidth: 0 }

  // Opened on the latest days, at the right end.
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [data.length, from])
  const widthPct = Math.max(100, (chart.length / DAYS_IN_VIEW) * 100)

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{o.title}</h1>
        <p className={s.sub}>{o.sub}</p>
      </header>

      <section className={s.card}>
        <div className={s.toolbar}>
          <div className={s.switch} role="group" aria-label={o.period}>
            {[...PERIODS, 'custom' as const].map((p) => (
              <button
                key={p}
                type="button"
                className={clsx(s.option, period === p && s.on)}
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
              >
                {p === 'custom' ? o.custom : o.days(p)}
              </button>
            ))}
          </div>
          <div className={s.series} role="group" aria-label={o.shown}>
            {(Object.keys(COLORS) as Series[]).map((k) => (
              <button
                key={k}
                type="button"
                className={clsx(s.chip, shown[k] && s.chipOn)}
                aria-pressed={shown[k]}
                aria-label={label[k]}
                onClick={() => setShown((v) => ({ ...v, [k]: !v[k] }))}
              >
                <span className={k === 'sleep' ? s.swatchBar : s.swatch} style={{ background: COLORS[k] }} aria-hidden />
                {label[k]}
              </button>
            ))}
          </div>
        </div>

        {/* A range of one's own: from and to, up to today, a year at most. */}
        {period === 'custom' && (
          <div className={s.range}>
            <DateField
              label={o.from}
              value={range.from}
              min={addDays(range.to, -(MAX_DAYS - 1))}
              max={range.to}
              onChange={(d) => d && setRange((r) => ({ ...r, from: d }))}
            />
            <span className={s.dash} aria-hidden>
              –
            </span>
            <DateField
              label={o.to}
              value={range.to}
              min={range.from}
              max={today}
              onChange={(d) => d && setRange((r) => ({ ...r, to: d }))}
            />
          </div>
        )}

        <div ref={scroller} className={s.chart} role="img" aria-label={o.chart}>
          <div className={s.chartInner} style={{ width: `${widthPct}%` }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                {/* A faint line down each day, so the lines' points on one day line up by eye. */}
                <CartesianGrid vertical horizontal={false} stroke="var(--border)" strokeOpacity={0.6} />
                <XAxis
                  dataKey="day"
                  tickFormatter={(d: string, i: number) => dayTick(d, i === 0)}
                  tick={{ fontSize: 11, fill: 'var(--fg-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                {/* No axes to read off: they would scroll away with the days; the tooltip has each value. */}
                <YAxis yAxisId="h" hide domain={[0, 12]} />
                <YAxis yAxisId="mood" hide domain={[0, 10]} />
                <YAxis yAxisId="tasks" hide domain={[0, 'dataMax + 2']} />
                <YAxis yAxisId="pct" hide domain={[0, 200]} />
                <Tooltip content={<OverviewTip />} cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }} />
                {shown.sleep && (
                  <Bar
                    yAxisId="h"
                    dataKey="sleep"
                    name={o.sleep}
                    fill={COLORS.sleep}
                    fillOpacity={0.45}
                    barSize={10}
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                  />
                )}
                {shown.mood && (
                  <Line
                    yAxisId="mood"
                    dataKey="mood"
                    name={o.mood}
                    stroke={COLORS.mood}
                    strokeWidth={3}
                    dot={{ ...dots, fill: COLORS.mood }}
                    activeDot={{ r: 5 }}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                {shown.tasks && (
                  <Line
                    yAxisId="tasks"
                    dataKey="tasks"
                    name={o.tasks}
                    stroke={COLORS.tasks}
                    strokeWidth={3}
                    dot={{ ...dots, fill: COLORS.tasks }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
                {shown.line && (
                  <Line
                    yAxisId="pct"
                    dataKey="line"
                    name={o.line}
                    stroke={COLORS.line}
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className={s.card} aria-label={o.bySleep}>
        <h2 className={s.h2}>{o.bySleep}</h2>
        <dl className={s.rows}>
          {buckets.map((b) => (
            <div key={b.bucket} className={s.row}>
              <dt>{o.bucket[b.bucket]}</dt>
              <dd>{b.days === 0 ? '—' : o.bucketLine(num(b.mood), num(b.tasks), b.days)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={s.card} aria-label={o.nextNight}>
        <h2 className={s.h2}>{o.nextNight}</h2>
        <p className={s.line}>{o.afterGood(after(night.afterGood))}</p>
        <p className={s.line}>{o.afterBad(after(night.afterBad))}</p>
      </section>
    </div>
  )
}
