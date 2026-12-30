import clsx from 'clsx'
import { TODAY_VIEWS, type TodayView } from '@/modules/tasks/api/taskSettings'
import { VIEW_ICONS } from './todayViewIcons'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './TodayViewPicker.module.scss'

/** The six views to pick from, each with a line on what it is. */
export function TodayViewOptions({ value, onPick }: { value: TodayView; onPick: (view: TodayView) => void }) {
  const t = useTasksT().todayViews
  return (
    <div role="radiogroup" aria-label={t.label}>
      {TODAY_VIEWS.map((v) => {
        const Icon = VIEW_ICONS[v]
        return (
          <label key={v} className={clsx(s.option, value === v && s.on)}>
            <input
              type="radio"
              name="today-view"
              className={s.radio}
              checked={value === v}
              onChange={() => onPick(v)}
              aria-label={t.names[v]}
            />
            <Icon size={18} className={s.icon} aria-hidden />
            <span className={s.text}>
              <span className={s.name}>{t.names[v]}</span>
              <span className={s.about}>{t.about[v]}</span>
            </span>
          </label>
        )
      })}
    </div>
  )
}
