import clsx from 'clsx'
import { TODAY_VIEWS } from '@/modules/tasks/api/taskSettings'
import { useTasksT } from '@/modules/tasks/i18n'
import { useTodayView } from '@/modules/tasks/useTodayView'
import p from '@/modules/tasks/pages/TasksPages.module.scss'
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
      <div className={p.list} role="radiogroup" aria-label={t.label}>
        <p className={s.hint}>{t.hint}</p>
        {TODAY_VIEWS.map((v) => (
          <label key={v} className={clsx(s.option, view === v && s.on)}>
            <input
              type="radio"
              name="today-view"
              className={s.radio}
              checked={view === v}
              onChange={() => pick(v)}
              aria-label={t.names[v]}
            />
            <span className={s.text}>
              <span className={s.name}>{t.names[v]}</span>
              <span className={s.about}>{t.about[v]}</span>
            </span>
          </label>
        ))}
      </div>
    </section>
  )
}
