import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { fetchPrayerDays, fetchPrayerSettings, PRAYERS, prayersKeys, type PrayerName } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import { nowTime } from './clock'
import { PrayerButtons } from './PrayerButtons'
import { PrayerTimeSheet, type PrayerTarget } from './PrayerTimeSheet'
import { usePrayerMarks } from './usePrayerMarks'
import s from './Prayers.module.scss'

/**
 * Today's five prayers, on Today while tracking is on. A tap marks one
 * prayed at the time of the tap; a prayed one opens its time, to change it
 * or take it back.
 */
export function PrayerCard({ today }: { today: string }) {
  const t = useTasksT()
  const change = usePrayerMarks()
  const [editing, setEditing] = useState<PrayerTarget | null>(null)
  const { data: settings } = useQuery({ queryKey: prayersKeys.settings, queryFn: fetchPrayerSettings })
  const { data: days } = useQuery({
    queryKey: prayersKeys.days(today, today),
    queryFn: () => fetchPrayerDays(today, today),
    enabled: settings?.enabled === true,
  })
  if (!settings?.enabled || !days?.[0]) return null
  const times = days[0].times
  const prayed = PRAYERS.filter((p) => times[p]).length

  const pick = (prayer: PrayerName) => {
    const time = times[prayer]
    if (time) setEditing({ day: today, prayer, time })
    else change({ day: today, prayer, time: nowTime() })
  }

  return (
    <section className={s.card} aria-label={t.prayers.title}>
      <div className={s.head}>
        <h2 className={s.title}>{t.prayers.title}</h2>
        <span className={s.count}>
          {prayed}/{PRAYERS.length}
        </span>
        <Link to="/tasks/prayers" className={s.more}>
          {t.prayers.open}
          <ChevronRight size={14} aria-hidden />
        </Link>
      </div>
      <PrayerButtons times={times} onPick={pick} />
      <PrayerTimeSheet
        target={editing}
        onSave={(time) => editing && change({ day: editing.day, prayer: editing.prayer, time })}
        onUnmark={() => editing && change({ day: editing.day, prayer: editing.prayer, time: null })}
        onClose={() => setEditing(null)}
      />
    </section>
  )
}
