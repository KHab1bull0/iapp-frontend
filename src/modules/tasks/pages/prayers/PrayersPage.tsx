import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Sunrise } from 'lucide-react'
import { BackButton } from '@/core/components/BackButton'
import { EmptyState } from '@/core/components/ui/EmptyState'
import { SegmentedControl } from '@/core/components/ui/SegmentedControl'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { StatGrid, StatTile } from '@/core/components/ui/StatTile'
import { useToday } from '@/core/hooks/useToday'
import { addDaysYmd, formatDay } from '@/core/lib/format'
import {
  fetchPrayerDays,
  fetchPrayerSettings,
  fetchPrayerStats,
  prayersKeys,
  setPrayerTracking,
  type PrayerDay,
  type PrayerName,
  type PrayerStats,
} from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import { nowTime } from '@/modules/tasks/prayers/clock'
import { PrayerButtons } from '@/modules/tasks/prayers/PrayerButtons'
import { PrayerTimeSheet, type PrayerTarget } from '@/modules/tasks/prayers/PrayerTimeSheet'
import { usePrayerMarks } from '@/modules/tasks/prayers/usePrayerMarks'
import p from '@/modules/tasks/prayers/Prayers.module.scss'
import shell from '@/pages/settings/settings.module.scss'
import s from '../TasksPages.module.scss'

type Range = 'week' | 'month' | 'all'
const RANGE_DAYS: Record<Exclude<Range, 'all'>, number> = { week: 7, month: 30 }
/** The days list reaches back a year at most. */
const MAX_DAYS = 366

/** Each prayer: prayed against missed, as a bar and two numbers. */
function ByPrayer({ stats }: { stats: PrayerStats }) {
  const t = useTasksT()
  return (
    <section className={p.card} aria-label={t.prayers.page.byPrayer}>
      <h2 className={p.title}>{t.prayers.page.byPrayer}</h2>
      <ul className={p.rows}>
        {stats.byPrayer.map((r) => {
          const name = t.prayers.names[r.prayer]
          const counted = r.prayed + r.missed
          const share = counted ? Math.round((r.prayed / counted) * 100) : 0
          return (
            <li key={r.prayer} className={p.row} aria-label={t.prayers.page.row(name, r.prayed, r.missed)}>
              <span className={p.rowName}>{name}</span>
              <span className={p.bar} aria-hidden>
                <span className={p.barFill} style={{ width: `${share}%` }} />
              </span>
              <span className={p.rowNums} aria-hidden>
                <span className={p.good}>{r.prayed}</span>
                <span className={r.missed ? p.bad : undefined}>{r.missed}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Tasks → Prayers: how many of the five were prayed and missed over a
 * period, each prayer apart, and the days one by one, where a past day can
 * still be marked or fixed.
 */
export function PrayersPage() {
  const t = useTasksT()
  const m = t.prayers.page
  const today = useToday()
  const qc = useQueryClient()
  const change = usePrayerMarks()
  const [range, setRange] = useState<Range>('week')
  const [editing, setEditing] = useState<PrayerTarget | null>(null)

  const settings = useQuery({ queryKey: prayersKeys.settings, queryFn: fetchPrayerSettings })
  const on = settings.data?.enabled === true
  const rangeFrom = range === 'all' ? null : addDaysYmd(today, -(RANGE_DAYS[range] - 1))
  const stats = useQuery({
    queryKey: prayersKeys.stats(today, rangeFrom),
    queryFn: () => fetchPrayerStats(today, rangeFrom),
    enabled: on,
  })
  // The days shown: the period's, from where counting began; today at least.
  const start = stats.data?.from ?? today
  const floor = addDaysYmd(today, -(MAX_DAYS - 1))
  const listFrom = [start, rangeFrom ?? start, floor].sort().at(-1)!
  const days = useQuery({
    queryKey: prayersKeys.days(listFrom, today),
    queryFn: () => fetchPrayerDays(listFrom, today),
    enabled: on && stats.isSuccess,
  })
  const turnOn = useMutation({
    mutationFn: () => setPrayerTracking(true, today),
    onSuccess: (next) => {
      qc.setQueryData(prayersKeys.settings, next)
      void qc.invalidateQueries({ queryKey: prayersKeys.all })
    },
  })

  const pick = (d: PrayerDay, prayer: PrayerName) => {
    const time = d.times[prayer]
    // Today's open one is marked now, as on Today; anything else asks the time.
    if (!time && d.day === today) change({ day: d.day, prayer, time: nowTime() })
    else setEditing({ day: d.day, prayer, time })
  }

  let body
  if (settings.isError || stats.isError || days.isError) {
    body = (
      <EmptyState
        title={m.loadFailed}
        action={{ label: t.retry, icon: RefreshCw, onClick: () => void qc.invalidateQueries({ queryKey: prayersKeys.all }) }}
      />
    )
  } else if (settings.data && !on) {
    body = (
      <EmptyState
        icon={Sunrise}
        title={m.off}
        description={m.offSub}
        action={{ label: m.turnOn, onClick: () => turnOn.mutate() }}
      />
    )
  } else if (!stats.data) {
    body = (
      <div className={p.stack} aria-busy="true">
        <span className="sr-only">{t.loading}</span>
        <Skeleton height={88} />
        <Skeleton height={220} />
      </div>
    )
  } else {
    const st = stats.data
    body = (
      <div className={p.stack}>
        <StatGrid columns={st.pending ? 3 : 2}>
          <StatTile label={m.prayed} value={String(st.prayed)} tone="success" />
          <StatTile label={m.missed} value={String(st.missed)} tone={st.missed ? 'danger' : 'default'} />
          {st.pending > 0 && <StatTile label={m.pending} value={String(st.pending)} />}
        </StatGrid>
        {st.from && <div className={p.since}>{m.since(formatDay(st.from))}</div>}
        <ByPrayer stats={st} />
        <section className={p.card} aria-label={m.days}>
          <h2 className={p.title}>{m.days}</h2>
          {days.data ? (
            <ul className={p.days}>
              {[...days.data].reverse().map((d) => (
                <li key={d.day} className={p.day}>
                  <span className={p.dayName}>{d.day === today ? m.today : formatDay(d.day)}</span>
                  <PrayerButtons compact times={d.times} past={d.day < today} onPick={(prayer) => pick(d, prayer)} />
                </li>
              ))}
            </ul>
          ) : (
            <Skeleton height={160} />
          )}
        </section>
      </div>
    )
  }

  return (
    <div className={s.page}>
      <BackButton fallback="/tasks" className={shell.backLink} label={t.back} />
      <header className={shell.pageHead}>
        <div>
          <h1 className={shell.h1}>{m.title}</h1>
          <div className={shell.pageSub}>{m.subtitle}</div>
        </div>
        {on && (
          <SegmentedControl
            value={range}
            onChange={setRange}
            label={m.range}
            size="sm"
            options={[
              { value: 'week', label: m.week },
              { value: 'month', label: m.month },
              { value: 'all', label: m.all },
            ]}
          />
        )}
      </header>
      {body}
      <PrayerTimeSheet
        target={editing}
        onSave={(time) => editing && change({ day: editing.day, prayer: editing.prayer, time })}
        onUnmark={() => editing && change({ day: editing.day, prayer: editing.prayer, time: null })}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}
