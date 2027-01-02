import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { fetchCategories, type Category } from '@/modules/finance/api/categories'
import { createTransaction, updateTransaction, type Transaction } from '@/modules/finance/api/transactions'
import { fetchWallets } from '@/modules/finance/api/wallets'
import { TransactionForm } from './TransactionForm'

vi.mock('@/modules/finance/api/transactions', async (orig) => ({
  ...(await orig<object>()),
  createTransaction: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
}))
vi.mock('@/modules/finance/api/categories', async (orig) => ({
  ...(await orig<object>()),
  fetchCategories: vi.fn(),
}))
vi.mock('@/modules/finance/api/categoryParents', async (orig) => ({
  ...(await orig<object>()),
  fetchCategoryParents: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/modules/finance/api/wallets', async (orig) => ({
  ...(await orig<object>()),
  fetchWallets: vi.fn(),
}))

const TAXI: Category = { id: 'c1', name: 'Taxi', type: 'expense', icon: '🚕', color: '#336699', parentId: null }

function renderForm(transaction?: Transaction) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <TransactionForm transaction={transaction} onSaved={() => {}} onCancel={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const amount = () => screen.getByRole('textbox', { name: 'Amount' })
const group = (name: string) => screen.getByRole('radiogroup', { name })

const base: Transaction = {
  id: 't1', amount: 50_000, currency: 'UZS', rate: null, baseAmount: 50_000, type: 'expense',
  note: null, date: '2027-01-02', time: '10:00', createdAt: '2027-01-02T10:00:00Z',
  category: TAXI, walletId: 'w-card', toWalletId: null,
}

describe('TransactionForm wallets', () => {
  beforeEach(() => {
    vi.mocked(fetchCategories).mockResolvedValue([TAXI])
    vi.mocked(fetchWallets).mockResolvedValue([
      { id: 'w-card', kind: 'card', balance: 238_500 },
      { id: 'w-cash', kind: 'cash', balance: 0 },
    ])
    vi.mocked(createTransaction).mockReset().mockResolvedValue({} as Transaction)
    vi.mocked(updateTransaction).mockReset().mockResolvedValue({} as Transaction)
  })

  test('an expense from the card by default; cash when picked', async () => {
    renderForm()
    const wallet = group('Wallet')
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Card' }).getAttribute('aria-checked')).toBe('true'))
    expect(wallet).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Cash' }))
    fireEvent.change(amount(), { target: { value: '20000' } })
    fireEvent.click(await screen.findByRole('radio', { name: /Taxi/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(createTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'expense', amount: 20_000, categoryId: 'c1', walletId: 'w-cash' }),
      ),
    )
  })

  test('a transfer: no category, no currency; from the one picked to the other', async () => {
    renderForm()
    fireEvent.click(screen.getByRole('radio', { name: 'Transfer' }))
    expect(screen.queryByRole('button', { name: '$' })).toBeNull()
    expect(screen.queryByText('Category')).toBeNull()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Card' }).getAttribute('aria-checked')).toBe('true'))
    expect(group('From')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Card' }))
    expect(screen.getByText('Card → Cash')).toBeTruthy()
    fireEvent.change(amount(), { target: { value: '100000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(createTransaction).toHaveBeenCalled())
    const sent = vi.mocked(createTransaction).mock.calls[0][0]
    expect(sent).toMatchObject({ type: 'transfer', amount: 100_000, walletId: 'w-card', toWalletId: 'w-cash' })
    expect(sent.categoryId).toBeUndefined()
    expect(sent.currency).toBeUndefined()
  })

  test('cash to card the other way round', async () => {
    renderForm()
    fireEvent.click(screen.getByRole('radio', { name: 'Transfer' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Cash' }))
    expect(screen.getByText('Cash → Card')).toBeTruthy()
    fireEvent.change(amount(), { target: { value: '5000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(createTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'transfer', walletId: 'w-cash', toWalletId: 'w-card' }),
      ),
    )
  })

  test('editing an expense keeps its wallet and offers no transfer', async () => {
    renderForm({ ...base, walletId: 'w-cash' })
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Cash' }).getAttribute('aria-checked')).toBe('true'))
    expect(screen.queryByRole('radio', { name: 'Transfer' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ walletId: 'w-cash' })),
    )
  })

  test('editing a transfer stays a transfer', async () => {
    renderForm({ ...base, type: 'transfer', category: null, walletId: 'w-cash', toWalletId: 'w-card' })
    expect(screen.queryByRole('radio', { name: /Expense/ })).toBeNull()
    expect(await screen.findByText('Cash → Card')).toBeTruthy()
  })

  test('an adjustment opens read-only: the note why, Delete, no Save', async () => {
    renderForm({ ...base, type: 'adjustment', category: null, amount: -42_000, baseAmount: -42_000 })
    expect(screen.getByText(/balance adjustment/)).toBeTruthy()
    expect(screen.getByText(/−42\s000/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Save/ })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Amount' })).toBeNull()
  })
})
