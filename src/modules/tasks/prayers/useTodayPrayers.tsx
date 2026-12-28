import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchPrayerDays, fetchPrayerSettings, PRAYERS, prayersKeys, type PrayerName } from '@/modules/tasks/api/prayers'
import { nowTime } from './clock'
import { PrayerTimeSheet, type PrayerTarget } from './PrayerTimeSheet'
import { usePrayerMarks } from './usePrayerMarks'

/**
 * Today's five prayers, for the cards that tick them (Today, the report):
 * null while tracking is off or loading. A tap marks one prayed now; a
 * prayed one opens its time (the sheet, to be rendered by the card).
 */
export function useTodayPrayers(today: string) {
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

  const pick = (prayer: PrayerName) => {
    const time = times[prayer]
    if (time) setEditing({ day: today, prayer, time })
    else change({ day: today, prayer, time: nowTime() })
  }

  const sheet = (
    <PrayerTimeSheet
      target={editing}
      onSave={(time) => editing && change({ day: editing.day, prayer: editing.prayer, time })}
      onUnmark={() => editing && change({ day: editing.day, prayer: editing.prayer, time: null })}
      onClose={() => setEditing(null)}
    />
  )
  return { times, prayed: PRAYERS.filter((p) => times[p]).length, pick, sheet }
}
