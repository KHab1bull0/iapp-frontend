import api from '@/core/api/axios'
import type { Category } from './categories'
import type { Currency } from './rates'

export interface Transaction {
  id: string
  /** As typed, in `currency`. */
  amount: number
  currency: Currency
  /** So'm per one unit, saved with it; null for so'm. */
  rate: number | null
  /** In so'm: what totals add up. */
  baseAmount: number
  /** Income and expense make the stats; a transfer and an adjustment move or fix a balance only. */
  type: TransactionType
  note: string | null
  date: string
  time?: string
  createdAt: string
  /** Income and expense only. */
  category: Pick<Category, 'id' | 'name' | 'icon' | 'color' | 'parentId'> | null
  /** The wallet it is in (a transfer's: where it leaves). */
  walletId: string
  /** A transfer's: where it arrives. */
  toWalletId: string | null
}

export type TransactionType = 'income' | 'expense' | 'transfer' | 'adjustment'

export interface PaginatedTransactions {
  data: Transaction[]
  hasMore: boolean
  page: number
  limit: number
}

export interface TransactionFilters {
  startDate?: string
  endDate?: string
  type?: TransactionType
  categoryId?: string
  /** All the categories under this parent. */
  parentId?: string
  search?: string
}

export interface CreateTransactionDto {
  amount: number
  currency?: Currency
  /** So'm per dollar, for a dollar one. */
  rate?: number
  /** Adjustments come only from a wallet's reconcile. */
  type: 'income' | 'expense' | 'transfer'
  /** Income and expense only. */
  categoryId?: string
  /** The card when left out. */
  walletId?: string
  /** A transfer's other wallet. */
  toWalletId?: string
  date: string
  time?: string
  note?: string
}

export type UpdateTransactionDto = Partial<CreateTransactionDto>

export const fetchTransactions = async (
  filters: TransactionFilters,
  page = 1,
  limit = 20,
): Promise<PaginatedTransactions> => {
  const { data } = await api.get<PaginatedTransactions>('/finance/transactions', {
    params: { ...filters, page, limit },
  })
  return data
}

/** Used by the edit page, which may be opened from a URL with no row in hand. */
export interface TypeTotal {
  count: number
  total: number
}
export type TransactionTotals = Record<'income' | 'expense', TypeTotal>

/** How many incomes and expenses the filters find, and their sums (the type is left out). */
export const fetchTransactionTotals = async (filters: TransactionFilters): Promise<TransactionTotals> => {
  const { type: _type, ...rest } = filters
  void _type
  const { data } = await api.get<TransactionTotals>('/finance/transactions/totals', { params: rest })
  return data
}

export const fetchTransaction = async (id: string): Promise<Transaction> => {
  const { data } = await api.get<Transaction>(`/finance/transactions/${id}`)
  return data
}

export const createTransaction = async (dto: CreateTransactionDto): Promise<Transaction> => {
  const { data } = await api.post<Transaction>('/finance/transactions', dto)
  return data
}

export const updateTransaction = async (
  id: string,
  dto: UpdateTransactionDto,
): Promise<Transaction> => {
  const { data } = await api.patch<Transaction>(`/finance/transactions/${id}`, dto)
  return data
}

export const deleteTransaction = async (id: string): Promise<void> => {
  await api.delete(`/finance/transactions/${id}`)
}
