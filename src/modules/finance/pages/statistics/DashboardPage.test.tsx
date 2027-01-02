import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { addMonths, currentMonth, formatAmount } from '@/core/lib/format'
import { fetchDashboard, type DashboardStats } from '@/modules/finance/api/stats'
import { fetchWallets, reconcileWallet } from '@/modules/finance/api/wallets'
import { DashboardPage } from './DashboardPage'
// The skeleton shapes are switched off (core/lib/skeletons); these check them when on.
import { SKELETONS } from '@/core/lib/skeletons'

const amount = (n: number) => formatAmount(n).replace(/\s+/g, ' ')

const STATS: DashboardStats = {
  totalBalance: 750000,
  totalIncome: 1000000,
  totalExpense: 250000,
  categoryBreakdown: [],
  monthlyChart: [],
  dailySpend: [
    { day: 1, current: 100000, previous: 50000 },
    { day: 2, current: 250000, previous: 200000 },
  ],
  recentTransactions: [],
}

vi.mock('@/modules/finance/api/stats', async (orig) => ({
  ...(await orig<object>()),
  fetchDashboard: vi.fn(),
}))
vi.mock('@/modules/finance/api/wallets', async (orig) => ({
  ...(await orig<object>()),
  fetchWallets: vi.fn(),
  reconcileWallet: vi.fn(),
}))

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** A request that answers only when the test says so. */
function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

describe('Statistics page', () => {
  beforeEach(() => {
    vi.mocked(fetchDashboard).mockReset()
    vi.mocked(fetchDashboard).mockResolvedValue(STATS)
    vi.mocked(fetchWallets).mockReset().mockResolvedValue([
      { id: 'w-card', kind: 'card', balance: 238_500 },
      { id: 'w-cash', kind: 'cash', balance: 0 },
    ])
    vi.mocked(reconcileWallet).mockReset().mockResolvedValue({ id: 'w-card', kind: 'card', balance: 250_000 })
  })

  test('each wallet with what is in it now', async () => {
    renderPage()
    const card = await screen.findByRole('button', { name: /^Adjust the balance: Card/ })
    expect(card.textContent?.replace(/\s+/g, ' ')).toContain(amount(238_500))
    expect(screen.getByRole('button', { name: /^Adjust the balance: Cash/ })).toBeTruthy()
  })

  test("a wallet's balance set to what is really there", async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /^Adjust the balance: Card/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Adjust the balance: Card' })
    expect(within(sheet).getByText(/On record/).textContent?.replace(/\s+/g, ' ')).toContain(amount(238_500))
    const input = within(sheet).getByRole('textbox', { name: 'Actual amount' })
    fireEvent.change(input, { target: { value: '250000' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adjust' }))
    await waitFor(() => expect(reconcileWallet).toHaveBeenCalledWith('w-card', 250_000))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Adjust the balance: Card' })).toBeNull())
  })

  test("leads with the month's balance, then income and expenses, the spending pace and one month switcher", async () => {
    renderPage()
    const hero = await screen.findByRole('region', { name: 'Balance' })
    expect(within(hero).getByText(`+${amount(750000)}`)).toBeTruthy()
    expect(screen.getByText(`+${amount(1000000)}`)).toBeTruthy()
    expect(screen.getByText(`−${amount(250000)}`)).toBeTruthy()
    // The spending chart keeps its pace line but not the amount (the Expenses tile has it).
    const trend = screen.getByRole('region', { name: 'Expenses: this month and last' })
    expect(within(trend).getByText('25% more than by this day last month')).toBeTruthy()
    expect(within(trend).queryByText(amount(250000))).toBeNull()
    expect(screen.getAllByRole('group', { name: 'Select month' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Next month' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Statistics page while loading', () => {
  beforeEach(() => {
    vi.mocked(fetchDashboard).mockReset()
  })

  test.skipIf(!SKELETONS)('shows the cards in outline, marked busy and named, with the month switcher already usable', () => {
    vi.mocked(fetchDashboard).mockReturnValue(new Promise(() => {}))
    renderPage()
    const label = screen.getByText('Loading statistics…')
    expect(label.closest('[aria-busy="true"]')).toBeTruthy()
    // The card titles are in place; the figures are not.
    expect(screen.getByText('Balance')).toBeTruthy()
    expect(screen.getByText('Spending by category')).toBeTruthy()
    expect(screen.getByText('Last 6 months')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Balance' })).toBeNull()
    expect(screen.getAllByRole('group', { name: 'Select month' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Previous month' }).hasAttribute('disabled')).toBe(false)
  })

  test("stepping to another month keeps this month's figures until the new ones arrive", async () => {
    const prev = addMonths(currentMonth(), -1)
    const next = deferred<DashboardStats>()
    vi.mocked(fetchDashboard).mockImplementation((month) =>
      month === prev ? next.promise : Promise.resolve(STATS),
    )
    renderPage()
    await screen.findByRole('region', { name: 'Balance' })

    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    await waitFor(() => expect(fetchDashboard).toHaveBeenLastCalledWith(prev))

    // No skeleton: the old figures stay, and the page says it is updating.
    const hero = screen.getByRole('region', { name: 'Balance' })
    expect(within(hero).getByText(`+${amount(750000)}`)).toBeTruthy()
    expect(document.querySelector('[data-loading]')).toBeNull()
    expect(hero.closest('[aria-busy="true"]')).toBeTruthy()
    expect(screen.getByText('Loading statistics…')).toBeTruthy()

    await act(async () => next.resolve({ ...STATS, totalBalance: 120000, totalIncome: 300000, totalExpense: 180000 }))
    const fresh = await screen.findByRole('region', { name: 'Balance' })
    await waitFor(() => expect(within(fresh).getByText(`+${amount(120000)}`)).toBeTruthy())
    expect(within(fresh).queryByText(`+${amount(750000)}`)).toBeNull()
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  test('a failed load still shows the error with a retry', async () => {
    vi.mocked(fetchDashboard).mockRejectedValue(new Error('offline'))
    renderPage()
    expect(await screen.findByText('Failed to load statistics')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })
})

describe('DashboardPage: parent categories', () => {
  test('a parent bar opens to its categories and closes', async () => {
    vi.mocked(fetchDashboard).mockReset()
    vi.mocked(fetchDashboard).mockResolvedValue({
      ...STATS,
      categoryBreakdown: [
        {
          kind: 'parent', categoryId: 'p1', name: 'Home bills', color: '#3b82f6', icon: '🏠', type: 'expense', total: 150000, percentage: 60,
          children: [
            { categoryId: 'c3', name: 'Power', color: '#eab308', icon: '⚡', type: 'expense', total: 100000, percentage: 40 },
            { categoryId: 'c2', name: 'Gas', color: '#f97316', icon: '🔥', type: 'expense', total: 50000, percentage: 20 },
          ],
        },
        { kind: 'category', categoryId: 'c1', name: 'Taxi', color: '#336699', icon: '🚕', type: 'expense', total: 100000, percentage: 40 },
      ],
    })
    renderPage()
    const parent = await screen.findByRole('button', { name: /Home bills/ })
    expect(parent.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Power')).toBeNull()
    fireEvent.click(parent)
    expect(parent.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Power')).toBeTruthy()
    expect(screen.getByText('Gas')).toBeTruthy()
    fireEvent.click(parent)
    expect(screen.queryByText('Power')).toBeNull()
    expect(screen.getByText('Taxi')).toBeTruthy()
  })
  test("the eye hides every amount on the page (shares stay), and the page keeps it", async () => {
    vi.mocked(fetchDashboard).mockReset()
    vi.mocked(fetchDashboard).mockResolvedValue({
      ...STATS,
      categoryBreakdown: [
        { kind: 'category', categoryId: 'c1', name: 'Taxi', color: '#336699', icon: '🚕', type: 'expense', total: 125000, percentage: 50 },
      ],
      recentTransactions: [
        {
          id: 't1', amount: 33000, currency: 'UZS', type: 'expense', note: 'Lunch', date: '2026-12-01',
          category: { name: 'Taxi', icon: '🚕', color: '#336699' },
        },
      ],
    })
    renderPage()
    const hero = await screen.findByRole('region', { name: 'Balance' })
    // The eye sits on the balance's own line, as on Home's card, a size up.
    const eye = within(hero).getByRole('button', { name: 'Hide amounts' })
    expect(eye.closest('div')?.textContent?.replace(/\s+/g, ' ')).toContain(amount(750000))
    expect(eye.querySelector('svg')?.getAttribute('width')).toBe('20')
    fireEvent.click(within(hero).getByRole('button', { name: 'Hide amounts' }))
    for (const n of [750000, 1000000, 250000, 125000, 33000]) {
      expect(screen.queryByText(new RegExp(amount(n)))).toBeNull()
    }
    expect(screen.getByText('50%')).toBeTruthy()
    expect(screen.getByText('Lunch')).toBeTruthy()
    expect(localStorage.getItem('iapp-money-hidden-stats')).toBe('true')
    localStorage.clear()
  })
})
