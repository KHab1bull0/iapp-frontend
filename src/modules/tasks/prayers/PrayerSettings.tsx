import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Switch } from '@/core/components/ui/Switch'
import { toast } from '@/core/components/ui/toast'
import { useToday } from '@/core/hooks/useToday'
import { fetchPrayerSettings, prayersKeys, setPrayerTracking } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'
import p from '@/modules/tasks/pages/TasksPages.module.scss'
import s from './Prayers.module.scss'

/** Tasks settings → Prayers: tracking on or off (off at first), and the way to its page. */
export function PrayerSettingsSection() {
  const t = useTasksT()
  const today = useToday()
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: prayersKeys.settings, queryFn: fetchPrayerSettings })
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => setPrayerTracking(enabled, today),
    onSuccess: (next) => {
      qc.setQueryData(prayersKeys.settings, next)
      void qc.invalidateQueries({ queryKey: prayersKeys.all })
    },
    onError: () => toast(t.prayers.failed, 'error'),
  })
  const on = data?.enabled === true

  return (
    <section className={p.section} aria-label={t.prayers.settings.title}>
      <div className={p.sectionHead}>
        <h2 className={p.sectionTitle}>{t.prayers.settings.title}</h2>
      </div>
      <div className={p.list}>
        <div className={s.settingRow}>
          <div className={s.settingText}>
            <span className={s.settingTitle}>{t.prayers.settings.track}</span>
            <span className={s.settingSub}>{t.prayers.settings.trackSub}</span>
          </div>
          <Switch
            checked={on}
            onChange={(next) => toggle.mutate(next)}
            label={t.prayers.settings.track}
            disabled={!data || toggle.isPending}
          />
        </div>
        {on && (
          <Link to="/tasks/prayers" className={s.settingLink}>
            {t.prayers.settings.open}
            <ChevronRight size={16} aria-hidden />
          </Link>
        )}
      </div>
    </section>
  )
}
