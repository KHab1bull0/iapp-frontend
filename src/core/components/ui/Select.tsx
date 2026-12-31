import clsx from 'clsx'
import * as RadixSelect from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { useIsMobile } from '@/core/hooks/useMediaQuery'
import s from './Select.module.scss'

export interface SelectOption<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  value: T
  onChange: (value: T) => void
  options: SelectOption<T>[]
  /** Read out for the control (no visible label of its own). */
  label: string
  disabled?: boolean
  className?: string
}

/**
 * One of a few values. On a computer the app's own list, styled like the
 * rest; on a phone the phone's own picker (a native select), which is what
 * thumbs know best.
 */
export function Select<T extends string>({ value, onChange, options, label, disabled, className }: Props<T>) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <span className={clsx(s.nativeWrap, className)}>
        <select
          className={s.native}
          value={value}
          aria-label={label}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as T)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={14} className={s.chevron} aria-hidden />
      </span>
    )
  }

  return (
    <RadixSelect.Root value={value} onValueChange={(v) => onChange(v as T)} disabled={disabled}>
      <RadixSelect.Trigger className={clsx(s.trigger, className)} aria-label={label}>
        <RadixSelect.Value />
        <RadixSelect.Icon className={s.icon}>
          <ChevronDown size={14} aria-hidden />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className={s.content} position="popper" sideOffset={4}>
          <RadixSelect.Viewport className={s.viewport}>
            {options.map((o) => (
              <RadixSelect.Item key={o.value} value={o.value} className={s.item}>
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className={s.indicator}>
                  <Check size={14} aria-hidden />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}
