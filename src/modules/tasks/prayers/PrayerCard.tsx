import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { PRAYERS } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import { PrayerButtons } from './PrayerButtons'
import { useTodayPrayers } from './useTodayPrayers'
import s from './Prayers.module.scss'

/**
 * Today's five prayers, on Today while tracking is on. A tap marks one
 * prayed at the time of the tap; a prayed one opens its time, to change it
 * or take it back.
 */
export function PrayerCard({ today }: { today: string }) {
  const t = useTasksT()
  const day = useTodayPrayers(today)
  if (!day) return null

  return (
    <section className={s.card} aria-label={t.prayers.title}>
      <div className={s.head}>
        <h2 className={s.title}>{t.prayers.title}</h2>
        <span className={s.count}>
          {day.prayed}/{PRAYERS.length}
        </span>
        <Link to="/tasks/prayers" className={s.more}>
          {t.prayers.open}
          <ChevronRight size={14} aria-hidden />
        </Link>
      </div>
      <PrayerButtons times={day.times} onPick={day.pick} />
      {day.sheet}
    </section>
  )
}
