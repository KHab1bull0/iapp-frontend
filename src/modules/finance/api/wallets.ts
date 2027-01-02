import api from '@/core/api/axios'

export type WalletKind = 'card' | 'cash'

/** A wallet and what is in it now, in so'm (worked out from its transactions). */
export interface Wallet {
  id: string
  kind: WalletKind
  balance: number
}

/** Under 'dashboard': every transaction mutation invalidates it, so balances refresh with them. */
export const walletsKey = ['dashboard', 'wallets'] as const

/** Card first, then cash. */
export async function fetchWallets(): Promise<Wallet[]> {
  const { data } = await api.get<Wallet[]>('/finance/wallets')
  return data
}

/** Sets a wallet to the money really there; the difference becomes an adjustment. */
export async function reconcileWallet(id: string, balance: number, date?: string): Promise<Wallet> {
  const { data } = await api.post<Wallet>(`/finance/wallets/${id}/reconcile`, { balance, date })
  return data
}
