import { useState } from 'react'
import clsx from 'clsx'
import { Plus, Wallet } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { categoryParentsKey, fetchCategoryParents } from '@/modules/finance/api/categoryParents'
import type { Transaction } from '@/modules/finance/api/transactions'
import { formatDay, formatAmount, formatMoney, formatSignedMoney, localClock, parseApiDate, CURRENCY } from '@/core/lib/format'
import { EmptyState } from '@/core/components/ui/EmptyState'
import { useQuickAdd } from '@/core/quickAdd/context'
import { useNavigate } from 'react-router-dom'
import { useIsMobile } from '@/core/hooks/useMediaQuery'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { LoadingBlock, Spinner, TextSkeleton } from '@/modules/finance/components/loading/Loading'
import { AddTransactionDialog } from './AddTransactionDialog'
import { useCategoryName, useFinanceT } from '@/modules/finance/i18n'
import { MASK, useMoneyHidden } from '@/modules/finance/lib/hiddenMoney'
import { useWalletName } from '@/modules/finance/lib/wallets'
import s from './TransactionList.module.scss'

function formatDayLabel(dateStr: string, words: { today: string; yesterday: string }) {
  const d = parseApiDate(dateStr)
  const today = new Date()
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return words.today
  if (d.toDateString() === yesterday.toDateString()) return words.yesterday
  return formatDay(dateStr)
}

function groupByDate(transactions: Transaction[]): [string, Transaction[]][] {
  const map = new Map<string, Transaction[]>()
  for (const tx of transactions) {
    const key = tx.date.slice(0, 10)
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(tx)
  }
  return Array.from(map.entries())
}

/** What a row shows on its left: a category's, or a transfer's or adjustment's own. */
function useRowLabel(tx: Transaction) {
  const t = useFinanceT()
  const catName = useCategoryName()
  const walletName = useWalletName()
  const { data: parents = [] } = useQuery({ queryKey: categoryParentsKey, queryFn: fetchCategoryParents })
  const cat = tx.category
  if (!cat) {
    const label =
      tx.type === 'transfer'
        ? t.wallets.route(walletName(tx.walletId), walletName(tx.toWalletId))
        : [t.wallets.adjustment, walletName(tx.walletId)].filter(Boolean).join(' · ')
    return { name: label, label, parentName: undefined, icon: tx.type === 'transfer' ? '⇄' : '⚖', color: 'var(--fg-muted)' }
  }
  const parent = cat.parentId ? parents.find((p) => p.id === cat.parentId) : undefined
  return {
    name: catName(cat.name),
    label: parent ? `${catName(cat.name)} · ${parent.name}` : catName(cat.name),
    parentName: parent?.name,
    icon: cat.icon,
    color: cat.color,
  }
}

function TransactionRow({ tx, onEdit }: { tx: Transaction; onEdit: (tx: Transaction) => void }) {
  const t = useFinanceT()
  const row = useRowLabel(tx)
  const usd = tx.currency === 'USD'
  // A transfer only moves money: no sign. An adjustment carries its own.
  const direction = tx.type === 'adjustment' ? (tx.amount > 0 ? 'income' : 'expense') : tx.type
  const signed = direction === 'transfer' ? formatMoney(tx.amount, tx.currency) : formatSignedMoney(tx.amount, direction, tx.currency)
  const amount = usd ? signed : `${signed} ${CURRENCY}`
  const time = tx.time ?? localClock(tx.createdAt)
  const tint = tx.category ? `${row.color}22` : 'var(--bg-elev-2)'

  return (
    <div className={s.swipeWrap}>
      <div className={s.txRow}>
        <button className={s.txMain} onClick={() => onEdit(tx)} aria-label={`${t.edit}: ${tx.note ?? row.name}, ${amount}`}>
          <span className={s.txCat} style={{ background: tint, color: row.color }} aria-hidden>
            {row.icon}
          </span>
          <span className={s.txMeta}>
            <span className={s.txTitle}>{tx.note ?? row.name}</span>
            {/* Under the note, its category; under a category, its parent. */}
            {(tx.note || row.parentName) && <span className={s.txSub}>{tx.note ? row.label : row.parentName}</span>}
          </span>
          {/* Desktop table columns; phones fold these into the line above. */}
          <span className={s.colCategory}>
            <span className={s.dot} style={{ background: row.color }} aria-hidden />
            {row.label}
          </span>
          <span className={s.colTime}>{time}</span>
          {/* Right side, as a bank statement: the time, the amount under it. */}
          <span className={s.txEnd}>
            <span className={s.txTime}>{time}</span>
            <span className={clsx(s.txAmt, direction === 'income' ? s.amtIn : direction === 'expense' && s.amtOut)}>
              {signed}
              {!usd && <span className={s.txCur}>{CURRENCY}</span>}
            </span>
            {/* A dollar one's so'm value, at the rate it was saved with. */}
            {usd && <span className={s.txBase}>≈ {formatAmount(tx.baseAmount)}</span>}
          </span>
        </button>
      </div>
    </div>
  )
}

interface Props {
  transactions: Transaction[]
  hasMore: boolean
  isFetchingMore: boolean
  onLoadMore: () => void
  /** Whether any filter is active — decides which empty state to show. */
  isFiltered: boolean
}

export function TransactionList({
  transactions, hasMore, isFetchingMore, onLoadMore, isFiltered,
}: Props) {
  const t = useFinanceT()
  const quickAdd = useQuickAdd()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [editing, setEditing] = useState<Transaction | null>(null)
  // The day totals follow Transactions' eye, like the totals at the top.
  const [hidden] = useMoneyHidden('transactions')
  // Phones: the edit page; desktop: the panel over the list.
  const openEdit = (tx: Transaction) =>
    isMobile ? navigate(`/finance/transactions/${tx.id}/edit`) : setEditing(tx)

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title={isFiltered ? t.tx.noMatches : t.tx.empty}
        description={isFiltered ? t.tx.noMatchesSub : t.tx.emptySub}
        action={isFiltered ? undefined : { label: t.tx.add, icon: Plus, onClick: () => quickAdd.open('finance.transaction') }}
      />
    )
  }

  const groups = groupByDate(transactions)

  return (
    <>
    <div className={s.groups}>
      {groups.map(([date, txs]) => {
        // In so'm, income and expenses apart: each one's so'm value, dollars at their saved rate.
        const sum = (type: Transaction['type']) =>
          txs.filter((x) => x.type === type).reduce((total, x) => total + (x.baseAmount ?? x.amount), 0)
        const income = sum('income')
        const expense = sum('expense')
        const money = (n: number) => (hidden ? MASK : `${formatAmount(n)} ${CURRENCY}`)
        return (
          <div key={date} className={s.dayGroup}>
            <div className={s.dayHead}>
              <span className={s.dayLabel}>{formatDayLabel(date, t)}</span>
              {/* Only what the day has: no "+0" on a day of spending alone. */}
              <span
                className={s.dayTotals}
                role="group"
                aria-label={hidden ? t.tx.dayTotals(MASK, MASK) : t.tx.dayTotals(money(income), money(expense))}
              >
                {income > 0 && <span className={clsx(s.dayTotal, s.amtIn)}>+{money(income)}</span>}
                {expense > 0 && <span className={clsx(s.dayTotal, s.amtOut)}>−{money(expense)}</span>}
              </span>
            </div>
            <div className={clsx(s.card, s.txList)}>
              {txs.map((tx) => <TransactionRow key={tx.id} tx={tx} onEdit={openEdit} />)}
            </div>
          </div>
        )
      })}

      {hasMore && (
        <div className={s.loadMore}>
          <button
            onClick={onLoadMore}
            disabled={isFetchingMore}
            aria-busy={isFetchingMore || undefined}
            className={s.btnSecondary}
          >
            {isFetchingMore && <Spinner />}
            {isFetchingMore ? t.loading : t.tx.loadMore}
          </button>
        </div>
      )}
    </div>

    <AddTransactionDialog
      open={editing !== null}
      onOpenChange={(v) => { if (!v) setEditing(null) }}
      transaction={editing}
    />
    </>
  )
}

// Title widths per placeholder row, so the rows don't read as one block.
const SKELETON_GROUPS = [[55, 40, 65], [45, 60, 50]]

/**
 * The list before it arrives: day groups of rows built from the real rows'
 * classes, so phones get the two-line rows and desktop the table columns,
 * each at the height the real one will have.
 */
export function TransactionListSkeleton() {
  const t = useFinanceT()
  return (
    <LoadingBlock label={t.tx.loadingList} className={s.groups}>
      {SKELETON_GROUPS.map((rows, g) => (
        <div key={g} className={s.dayGroup} aria-hidden>
          <div className={s.dayHead}>
            <span className={s.dayLabel}>
              <TextSkeleton width={72} />
            </span>
            <span className={s.dayTotal}>
              <TextSkeleton width={56} />
            </span>
          </div>
          <div className={clsx(s.card, s.txList)}>
            {rows.map((w, i) => (
              <div key={i} className={s.swipeWrap}>
                <div className={clsx(s.txRow, s.skeletonRow)}>
                  <div className={s.txMain}>
                    <Skeleton width="var(--tile-md)" height="var(--tile-md)" radius="12px" />
                    <span className={s.txMeta}>
                      <span className={s.txTitle}>
                        <TextSkeleton width={`${w}%`} />
                      </span>
                      <span className={s.txSub}>
                        <TextSkeleton width="35%" />
                      </span>
                    </span>
                    <span className={s.colCategory}>
                      <TextSkeleton width={96} />
                    </span>
                    <span className={s.colTime}>
                      <TextSkeleton width={36} />
                    </span>
                    <span className={s.txEnd}>
                      <span className={s.txTime}>
                        <TextSkeleton width={36} />
                      </span>
                      <span className={s.txAmt}>
                        <TextSkeleton width={88} />
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </LoadingBlock>
  )
}
