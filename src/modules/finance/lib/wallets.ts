import { useQuery } from '@tanstack/react-query'
import { fetchWallets, walletsKey, type Wallet } from '@/modules/finance/api/wallets'
import { useFinanceT } from '@/modules/finance/i18n'

/** The user's wallets with their balances: card, then cash. */
export function useWallets() {
  return useQuery({ queryKey: walletsKey, queryFn: fetchWallets })
}

/** A wallet's name by its id ("Card", "Cash"); empty until the wallets arrive. */
export function useWalletName(): (id: string | null | undefined) => string {
  const t = useFinanceT()
  const { data = [] } = useWallets()
  return (id) => {
    const w = data.find((x) => x.id === id)
    return w ? t.wallets[w.kind] : ''
  }
}

export type { Wallet }
