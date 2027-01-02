import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Banknote, CreditCard } from 'lucide-react'
import { CURRENCY, formatAmount } from '@/core/lib/format'
import { Sheet } from '@/core/components/ui/Sheet'
import { toast } from '@/core/components/ui/toast'
import { reconcileWallet, type Wallet } from '@/modules/finance/api/wallets'
import { Spinner } from '@/modules/finance/components/loading/Loading'
import { useFinanceT } from '@/modules/finance/i18n'
import { MASK } from '@/modules/finance/lib/hiddenMoney'
import { cleanNumber, grouped } from '@/modules/finance/lib/numberInput'
import { useWallets } from '@/modules/finance/lib/wallets'
import s from './WalletBalances.module.scss'

/**
 * What is in each wallet now (not as at the month shown): tap one to set it
 * to the money really there, the difference written as an adjustment.
 */
export function WalletBalances({ hidden = false }: { hidden?: boolean }) {
  const t = useFinanceT()
  const { data: wallets } = useWallets()
  const [open, setOpen] = useState<Wallet | null>(null)
  if (!wallets?.length) return null

  return (
    <>
      <div className={s.row}>
        {wallets.map((w) => {
          const Icon = w.kind === 'cash' ? Banknote : CreditCard
          return (
            <button
              key={w.id}
              type="button"
              className={s.wallet}
              aria-label={`${t.wallets.reconcileFor(t.wallets[w.kind])}, ${hidden ? MASK : formatAmount(w.balance)} ${CURRENCY}`}
              onClick={() => setOpen(w)}
            >
              <span className={s.icon} aria-hidden>
                <Icon size={16} />
              </span>
              <span className={s.meta}>
                <span className={s.label}>{t.wallets[w.kind]}</span>
                <span className={s.value}>
                  {hidden ? MASK : formatAmount(w.balance)} <span className={s.currency}>{CURRENCY}</span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <Sheet
        desktop="panel"
        open={open !== null}
        onOpenChange={(v) => !v && setOpen(null)}
        title={open ? t.wallets.reconcileFor(t.wallets[open.kind]) : ''}
        description={t.wallets.reconcileHint}
      >
        {open && <ReconcileForm key={open.id} wallet={open} onDone={() => setOpen(null)} />}
      </Sheet>
    </>
  )
}

function ReconcileForm({ wallet, onDone }: { wallet: Wallet; onDone: () => void }) {
  const t = useFinanceT()
  const qc = useQueryClient()
  const [value, setValue] = useState(String(Math.max(0, Math.round(wallet.balance))))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving || value === '') return
    setSaving(true)
    setError('')
    try {
      await reconcileWallet(wallet.id, Number(value))
      await qc.invalidateQueries({ queryKey: ['dashboard'] })
      await qc.invalidateQueries({ queryKey: ['transactions'] })
      toast(t.wallets.saved, 'success')
      onDone()
    } catch {
      setError(t.wallets.failed)
      setSaving(false)
    }
  }

  return (
    <form className={s.form} onSubmit={submit}>
      <p className={s.now}>{t.wallets.now(`${formatAmount(wallet.balance)} ${CURRENCY}`)}</p>
      <label className={s.field}>
        <span className={s.fieldLabel}>{t.wallets.actual}</span>
        <div className={s.inputWrap}>
        <input
          className={s.input}
          inputMode="numeric"
          aria-label={t.wallets.actual}
          value={grouped(value)}
          placeholder="0"
          onChange={(e) => {
            setValue(cleanNumber(e.target.value, false, 10))
            setError('')
          }}
        />
        </div>
      </label>
      {error && (
        <div className={s.error} role="alert">
          {error}
        </div>
      )}
      <div data-form-actions>
        <button type="button" className={s.btnSecondary} onClick={onDone}>
          {t.cancel}
        </button>
        <button type="submit" className={s.btnPrimary} disabled={saving} aria-busy={saving || undefined}>
          {saving && <Spinner />}
          {t.wallets.save}
        </button>
      </div>
    </form>
  )
}
