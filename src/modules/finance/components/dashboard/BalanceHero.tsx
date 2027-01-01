import type { ReactNode } from 'react'
import clsx from 'clsx'
import { TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { CURRENCY, formatAmount, formatSigned } from '@/core/lib/format'
import { useFinanceT } from '@/modules/finance/i18n'
import { TextSkeleton } from '@/modules/finance/components/loading/Loading'
import { staleClass } from '@/modules/finance/components/loading/stale'
import { MASK } from '@/modules/finance/lib/hiddenMoney'
import s from './SpendHero.module.scss'

/**
 * The Statistics page's headline card: the balance, big, with the sign
 * written out (one running total of all the money, as at the month's end;
 * a new month starts from it, not from nothing), and under it the month's
 * own income and expenses (in the same currency).
 */
export function BalanceHero({
  balance,
  income,
  expense,
  accessory,
  stale = false,
  hidden = false,
  eye,
}: {
  balance: number
  income: number
  expense: number
  /** On the right of the title, e.g. the month switcher. */
  accessory?: ReactNode
  /** Another month's figures, kept while this one's load: dimmed (the accessory is not). */
  stale?: boolean
  /** The amounts as dots (the page's eye is off). */
  hidden?: boolean
  /** The eye: at the end of the balance's line, as on Home's card. */
  eye?: ReactNode
}) {
  const t = useFinanceT()
  const dim = staleClass(stale)
  const money = (text: string) => (hidden ? MASK : text)
  return (
    <section className={s.hero} aria-label={t.balance}>
      <div className={s.head}>
        <span className={s.headIcon} aria-hidden>
          <Wallet size={18} />
        </span>
        <span className={s.headTitle}>{t.balance}</span>
        {accessory && <div className={s.headAccessory}>{accessory}</div>}
      </div>
      <div className={clsx(s.amount, dim)}>
        {money(balance === 0 ? formatAmount(0) : formatSigned(balance, balance > 0 ? 'income' : 'expense'))}
        <span className={s.currency}>{CURRENCY}</span>
        {eye && <span className={s.amountEye}>{eye}</span>}
      </div>
      <div className={clsx(s.flows, dim)}>
        <div className={s.flow}>
          <span className={clsx(s.flowIcon, s.flowIn)} aria-hidden>
            <TrendingUp size={16} />
          </span>
          <div>
            <div className={s.flowLabel}>{t.income}</div>
            <div className={clsx(s.flowValue, s.flowValueIn)}>{money(`+${formatAmount(income)}`)}</div>
          </div>
        </div>
        <div className={s.flow}>
          <span className={clsx(s.flowIcon, s.flowOut)} aria-hidden>
            <TrendingDown size={16} />
          </span>
          <div>
            <div className={s.flowLabel}>{t.expense}</div>
            <div className={clsx(s.flowValue, s.flowValueOut)}>{money(`−${formatAmount(expense)}`)}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * The balance card before its figures arrive: the same head (with the month
 * switcher, so it can be used meanwhile), the labels, and a bar where each
 * number goes.
 */
export function BalanceHeroSkeleton({ accessory }: { accessory?: ReactNode }) {
  const t = useFinanceT()
  return (
    <div className={s.hero}>
      <div className={s.head}>
        <span className={s.headIcon} aria-hidden>
          <Wallet size={18} />
        </span>
        <span className={s.headTitle}>{t.balance}</span>
        {accessory && <div className={s.headAccessory}>{accessory}</div>}
      </div>
      <div className={s.amount}>
        <TextSkeleton width={180} />
        {/* The currency's small text on the big figure's baseline makes the row
            taller than either: held here, unseen, so the card keeps its height. */}
        <span className={s.currency} style={{ visibility: 'hidden' }} aria-hidden>
          so'm
        </span>
      </div>
      <div className={s.flows}>
        <div className={s.flow}>
          <span className={clsx(s.flowIcon, s.flowIn)} aria-hidden>
            <TrendingUp size={16} />
          </span>
          <div>
            <div className={s.flowLabel}>{t.income}</div>
            <div className={s.flowValue}>
              <TextSkeleton width={96} />
            </div>
          </div>
        </div>
        <div className={s.flow}>
          <span className={clsx(s.flowIcon, s.flowOut)} aria-hidden>
            <TrendingDown size={16} />
          </span>
          <div>
            <div className={s.flowLabel}>{t.expense}</div>
            <div className={s.flowValue}>
              <TextSkeleton width={96} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
