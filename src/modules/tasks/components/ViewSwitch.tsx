import clsx from 'clsx'
import { LayoutGrid, List } from 'lucide-react'
import type { TaskViewMode } from '@/modules/tasks/lib/viewMode'
import { useTasksT } from '@/modules/tasks/i18n'
import s from './ViewSwitch.module.scss'

/** Cards or a plain list: two icons in a pill, the chosen one lit. */
export function ViewSwitch({
  value,
  onChange,
  className,
}: {
  value: TaskViewMode
  onChange: (v: TaskViewMode) => void
  className?: string
}) {
  const t = useTasksT().view
  const options = [
    { v: 'cards' as const, icon: LayoutGrid, label: t.cards },
    { v: 'list' as const, icon: List, label: t.list },
  ]
  return (
    <div className={clsx(s.switch, className)} role="group" aria-label={t.label}>
      {options.map(({ v, icon: Icon, label }) => (
        <button
          key={v}
          type="button"
          className={clsx(s.option, value === v && s.on)}
          aria-pressed={value === v}
          aria-label={label}
          title={label}
          onClick={() => onChange(v)}
        >
          <Icon size={15} aria-hidden />
        </button>
      ))}
    </div>
  )
}
