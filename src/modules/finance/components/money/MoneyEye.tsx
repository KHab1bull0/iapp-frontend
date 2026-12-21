import clsx from 'clsx'
import { Eye, EyeOff } from 'lucide-react'
import { useFinanceT } from '@/modules/finance/i18n'
import s from './MoneyEye.module.scss'

/** The eye that hides or shows a page's amounts (crossed out while they are hidden). */
export function MoneyEye({
  hidden,
  onToggle,
  className,
  size = 16,
}: {
  hidden: boolean
  onToggle: () => void
  className?: string
  /** The icon's size; the button grows with it. */
  size?: number
}) {
  const t = useFinanceT().money
  return (
    <button
      type="button"
      className={clsx(s.eye, className)}
      aria-label={hidden ? t.show : t.hide}
      aria-pressed={hidden}
      title={hidden ? t.show : t.hide}
      onClick={onToggle}
      style={size > 16 ? { width: size + 16, height: size + 16 } : undefined}
    >
      {hidden ? <EyeOff size={size} aria-hidden /> : <Eye size={size} aria-hidden />}
    </button>
  )
}
