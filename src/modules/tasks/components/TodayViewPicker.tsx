import { useTasksT } from '@/modules/tasks/i18n'
import { useTodayView } from '@/modules/tasks/useTodayView'
import p from '@/modules/tasks/pages/TasksPages.module.scss'
import { TodayViewOptions } from './TodayViewOptions'
import s from './TodayViewPicker.module.scss'

/** Tasks settings → how Today is drawn: one of six, kept on the account. */
export function TodayViewPicker() {
  const t = useTasksT().todayViews
  const [view, pick] = useTodayView()
  return (
    <section className={p.section} aria-labelledby="today-view-title">
      <div className={p.sectionHead}>
        <h2 id="today-view-title" className={p.sectionTitle}>
          {t.label}
        </h2>
      </div>
      <div className={p.list}>
        <p className={s.hint}>{t.hint}</p>
        <TodayViewOptions value={view} onPick={pick} />
      </div>
    </section>
  )
}
