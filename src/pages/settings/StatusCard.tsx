import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Skeleton, SkeletonGroup } from '@/core/components/ui/Skeleton'
import s from './settings.module.scss'

type Tone = 'on' | 'muted' | 'danger'

interface StatusProps {
  icon: LucideIcon
  tone: Tone
  title: string
  hint?: string
  steps?: string[]
  children?: ReactNode
}

/** Where a feature stands (push on this device, Telegram, the assistant), what can be done, and the button to do it. */
export function StatusCard({ icon: Icon, tone, title, hint, steps, children }: StatusProps) {
  return (
    <section className={clsx(s.card, s.settingsCard)} aria-label={title}>
      <div className={s.pushStatus}>
        <span className={clsx(s.pushIcon, s[`pushIcon_${tone}`])} aria-hidden>
          <Icon size={20} />
        </span>
        <div className={s.rowText}>
          <h2 className={s.h3}>{title}</h2>
          {hint && <div className={s.rowSub}>{hint}</div>}
        </div>
      </div>
      {steps && (
        <ol className={s.pushSteps}>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {children && <div className={s.pushActions}>{children}</div>}
    </section>
  )
}

/** A StatusCard while this device's push state is worked out: icon, two lines, a button. */
export function StatusSkeleton() {
  return (
    <SkeletonGroup className={clsx(s.card, s.settingsCard)}>
      <div className={s.pushStatus}>
        <Skeleton width="var(--tile-lg)" height="var(--tile-lg)" radius="var(--radius-sm)" />
        <div className={s.statusSkeletonText}>
          <Skeleton width="50%" height="var(--lh-title)" />
          <Skeleton width="80%" height="var(--lh-meta)" />
        </div>
      </div>
      <div className={s.pushActions}>
        <Skeleton width={160} height="var(--control-md)" radius="var(--radius-md)" />
      </div>
    </SkeletonGroup>
  )
}
