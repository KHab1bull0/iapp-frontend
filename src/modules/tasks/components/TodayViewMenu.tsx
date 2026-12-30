import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Sheet } from '@/core/components/ui/Sheet'
import type { TodayView } from '@/modules/tasks/api/taskSettings'
import { useTasksT } from '@/modules/tasks/i18n'
import { TodayViewOptions } from './TodayViewOptions'
import { VIEW_ICONS } from './todayViewIcons'
import s from './TodayViewPicker.module.scss'

/**
 * Today's one view button: the view that's on, and the six to pick from in
 * a sheet (from the bottom on a phone). The pick is kept on the account, as
 * in Tasks settings.
 */
export function TodayViewMenu({ value, onPick }: { value: TodayView; onPick: (view: TodayView) => void }) {
  const t = useTasksT().todayViews
  const [open, setOpen] = useState(false)
  const Icon = VIEW_ICONS[value]
  return (
    <>
      <button type="button" className={s.menuButton} onClick={() => setOpen(true)} aria-label={t.button(t.names[value])}>
        <Icon size={15} aria-hidden />
        <span className={s.menuName}>{t.names[value]}</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t.label} description={t.hint}>
        <TodayViewOptions
          value={value}
          onPick={(view) => {
            onPick(view)
            setOpen(false)
          }}
        />
      </Sheet>
    </>
  )
}
