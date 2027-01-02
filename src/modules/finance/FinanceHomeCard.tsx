import { useQuery } from '@tanstack/react-query'
import { RefreshCw, Wallet } from 'lucide-react'
import { HomeCard } from '@/core/components/HomeCard'
import { CURRENCY, currentMonth, formatAmount, formatMonthLong, formatSigned } from '@/core/lib/format'
import { fetchFinanceSummary, financeSummaryKey } from './api/summary'
import { useFinanceT } from './i18n'
import { MASK, useMoneyHidden } from './lib/hiddenMoney'
import { MoneyEye } from './components/money/MoneyEye'
import { TextSkeleton } from './components/loading/Loading'
import { useWallets } from './lib/wallets'
import s from './FinanceHomeCard.module.scss'

/** Home: the balance (all the money there is, and where: card, cash), and this month's income and expenses. Adding goes through the shell's "+". */
export function FinanceHomeCard() {
  const t = useFinanceT()
  const month = currentMonth()
  const [hidden, toggleHidden] = useMoneyHidden('home')
  const money = (text: string) => (hidden ? MASK : text)
  const { data, isError, refetch } = useQuery({
    queryKey: financeSummaryKey(month),
    queryFn: () => fetchFinanceSummary(month),
  })
  const { data: wallets } = useWallets()

  return (
    <HomeCard
      icon={Wallet}
      title={t.title}
      to="/finance/transactions"
      linkLabel={t.home.open}
      accessory={<span className={s.period}>{formatMonthLong(month)}</span>}
    >
      {isError ? (
        <div className={s.error}>
          {t.home.failed}
          <button className={s.retry} onClick={() => void refetch()}>
            <RefreshCw size={14} /> {t.retry}
          </button>
        </div>
      ) : (
        <div className={s.body} aria-busy={!data || undefined}>
          {!data && <span className="sr-only">{t.home.loading}</span>}
          <div>
            <div className={s.labelRow}>
              <div className={s.label}>{t.home.balance}</div>
              <MoneyEye hidden={hidden} onToggle={toggleHidden} size={20} />
            </div>
            <div className={s.headline}>
              {data ? (
                money(
                  data.totalBalance === 0
                    ? formatAmount(0)
                    : formatSigned(data.totalBalance, data.totalBalance > 0 ? 'income' : 'expense'),
                )
              ) : (
                <TextSkeleton width={140} />
              )}
              <span className={s.currency}>{CURRENCY}</span>
            </div>
            {/* Where it is: on the card, in cash. */}
            {wallets && wallets.length > 0 && (
              <div className={s.label}>
                {wallets.map((w) => `${t.wallets[w.kind]} ${money(formatAmount(w.balance))}`).join(' · ')}
              </div>
            )}
          </div>
          <div className={s.flows}>
            <div>
              <div className={s.label}>{t.income}</div>
              <div className={s.income}>{data ? money(`+${formatAmount(data.totalIncome)}`) : <TextSkeleton width={80} />}</div>
            </div>
            <div>
              <div className={s.label}>{t.expense}</div>
              <div className={s.expense}>{data ? money(`−${formatAmount(data.totalExpense)}`) : <TextSkeleton width={80} />}</div>
            </div>
          </div>
        </div>
      )}
    </HomeCard>
  )
}
