import { useQuery } from '@tanstack/react-query'
import { Sunrise } from 'lucide-react'
import { HomeCard } from '@/core/components/HomeCard'
import { ProgressRing } from '@/core/components/ui/Progress'
import { useToday } from '@/core/hooks/useToday'
import { addDaysYmd } from '@/core/lib/format'
import { fetchPrayerStats, PRAYERS, prayersKeys } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import { PrayerButtons } from './PrayerButtons'
import { useTodayPrayers } from './useTodayPrayers'
import s from './Prayers.module.scss'

/** The report: today's five prayers ticked right here, and how the last 7 days went. Only while tracking is on. */
export function PrayersHomeCard() {
  const t = useTasksT()
  const today = useToday()
  const day = useTodayPrayers(today)
  const from = addDaysYmd(today, -6)
  // Same key as the Prayers page's 7 days, so the two share one request.
  const { data: week } = useQuery({
    queryKey: prayersKeys.stats(today, from),
    queryFn: () => fetchPrayerStats(today, from),
    enabled: day !== null,
  })
  if (!day) return null

  return (
    <HomeCard
      icon={Sunrise}
      title={t.prayers.title}
      to="/tasks/prayers"
      linkLabel={t.prayers.home.open}
      accessory={
        <ProgressRing
          value={day.prayed}
          max={PRAYERS.length}
          label={t.prayers.home.progress(day.prayed, PRAYERS.length)}
          size={44}
          stroke={5}
        >
          <span className={s.ringText}>
            {day.prayed}/{PRAYERS.length}
          </span>
        </ProgressRing>
      }
    >
      <PrayerButtons times={day.times} onPick={day.pick} />
      <div className={s.weekLine}>{week ? t.prayers.home.week(week.prayed, week.missed) : '\u00a0'}</div>
      {day.sheet}
    </HomeCard>
  )
}
