import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { currentMonth, formatAmount } from '@/core/lib/format'
import { financeSummaryKey } from './api/summary'
import { walletsKey } from './api/wallets'
import { FinanceHomeCard } from './FinanceHomeCard'

// Testing Library collapses the DOM's no-break spaces; do the same to the expectation.
const amount = (n: number) => formatAmount(n).replace(/\s+/g, ' ')

describe('FinanceHomeCard', () => {
  test('under the balance, what is on the card and in cash', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    const month = currentMonth()
    qc.setQueryData(financeSummaryKey(month), { month, totalBalance: 238500, totalIncome: 0, totalExpense: 0 })
    qc.setQueryData(walletsKey, [
      { id: 'w-card', kind: 'card', balance: 200000 },
      { id: 'w-cash', kind: 'cash', balance: 38500 },
    ])
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <FinanceHomeCard />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByText(`Card ${amount(200000)} · Cash ${amount(38500)}`)).toBeTruthy()
  })

  test("leads with the balance, then this month's income and expenses, and links to finance", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    const month = currentMonth()
    qc.setQueryData(financeSummaryKey(month), {
      month,
      totalBalance: 750000,
      totalIncome: 1000000,
      totalExpense: 250000,
    })

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <FinanceHomeCard />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByText('Balance')).toBeTruthy()
    expect(screen.getByText(`+${amount(750000)}`)).toBeTruthy()
    expect(screen.getByText(`+${amount(1000000)}`)).toBeTruthy()
    expect(screen.getByText(`−${amount(250000)}`)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open Finance' }).getAttribute('href')).toBe('/finance/transactions')
    // No add button of its own ("+" in the shell is the one way to add): the eye only.
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Hide amounts'])
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  test('opened offline, the card waits instead of crashing', () => {
    // A paused query (no network) is pending but not fetching, so isLoading is false.
    onlineManager.setOnline(false)
    try {
      render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <FinanceHomeCard />
          </MemoryRouter>
        </QueryClientProvider>,
      )
      expect(screen.getByText('Balance')).toBeTruthy()
      // Waiting is shown as waiting: busy, and named for screen readers.
      expect(screen.getByText('Loading this month…').closest('[aria-busy="true"]')).toBeTruthy()
    } finally {
      onlineManager.setOnline(true)
    }
  })

  test('the eye hides the amounts, and the card keeps them hidden next time', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    const month = currentMonth()
    qc.setQueryData(financeSummaryKey(month), { month, totalBalance: 750000, totalIncome: 1000000, totalExpense: 250000 })
    const view = () => (
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <FinanceHomeCard />
        </MemoryRouter>
      </QueryClientProvider>
    )
    const { unmount } = render(view())
    fireEvent.click(screen.getByRole('button', { name: 'Hide amounts' }))
    expect(screen.queryByText(`+${amount(750000)}`)).toBeNull()
    expect(screen.queryByText(`+${amount(1000000)}`)).toBeNull()
    expect(screen.queryByText(`−${amount(250000)}`)).toBeNull()
    expect(screen.getAllByText('•••••').length).toBe(3)
    unmount()

    render(view())
    expect(screen.getAllByText('•••••').length).toBe(3)
    fireEvent.click(screen.getByRole('button', { name: 'Show amounts' }))
    expect(screen.getByText(`+${amount(750000)}`)).toBeTruthy()
    localStorage.clear()
  })
})
