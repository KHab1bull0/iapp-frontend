import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Memory } from '@/core/assistant/memories'
import { AssistantMemory } from './AssistantMemory'

const api = vi.hoisted(() => ({ fetchMemories: vi.fn(), updateMemory: vi.fn(), removeMemory: vi.fn() }))
vi.mock('@/core/assistant/memories', async (orig) => ({ ...(await orig<object>()), ...api }))

const m = (id: string, text: string): Memory => ({ id, text, createdAt: '2026-12-30T10:00:00Z' })

function renderIt() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AssistantMemory />
    </QueryClientProvider>,
  )
}

describe('AssistantMemory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    let saved = [m('a', 'Salary comes on the 10th'), m('b', 'No coffee')]
    api.fetchMemories.mockImplementation(async () => saved)
    api.updateMemory.mockImplementation(async (id: string, text: string) => {
      saved = saved.map((x) => (x.id === id ? { ...x, text } : x))
      return saved.find((x) => x.id === id)
    })
    api.removeMemory.mockImplementation(async (id: string) => {
      saved = saved.filter((x) => x.id !== id)
    })
  })

  test('says how many facts are kept', async () => {
    renderIt()
    expect(await screen.findByText('2 facts kept')).toBeTruthy()
  })

  test('nothing kept: says how to keep one', async () => {
    api.fetchMemories.mockResolvedValue([])
    renderIt()
    expect(await screen.findByText('Nothing kept yet. Write “remember: …” to the bot.')).toBeTruthy()
  })

  test('lists them; one is corrected, another deleted', async () => {
    renderIt()
    fireEvent.click(await screen.findByRole('button', { name: 'View the kept facts' }))
    const list = await screen.findByRole('list', { name: 'Memory' })
    expect(within(list).getByText('Salary comes on the 10th')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Edit: Salary comes on the 10th' }))
    const field = screen.getByLabelText('Fact') as HTMLTextAreaElement
    fireEvent.change(field, { target: { value: 'Salary comes on the 15th' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.updateMemory).toHaveBeenCalledWith('a', 'Salary comes on the 15th'))
    expect(await screen.findByText('Salary comes on the 15th')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Delete: No coffee' }))
    await waitFor(() => expect(api.removeMemory).toHaveBeenCalledWith('b'))
    await waitFor(() => expect(screen.queryByText('No coffee')).toBeNull())
  })
})
