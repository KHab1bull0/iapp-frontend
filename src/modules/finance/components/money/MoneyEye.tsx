import clsx from 'clsx'
import { Eye, EyeOff } from 'lucide-react'
import { useFinanceT } from '@/modules/finance/i18n'
import s from './MoneyEye.module.scss'

/** The eye that hides or shows a page's amounts (crossed out while they are hidden). */
export function MoneyEye({ hidden, onToggle, className }: { hidden: boolean; onToggle: () => void; className?: string }) {
  const t = useFinanceT().money
  return (
    <button
      type="button"
      className={clsx(s.eye, className)}
      aria-label={hidden ? t.show : t.hide}
      aria-pressed={hidden}
      title={hidden ? t.show : t.hide}
      onClick={onToggle}
    >
      {hidden ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
    </button>
  )
}
