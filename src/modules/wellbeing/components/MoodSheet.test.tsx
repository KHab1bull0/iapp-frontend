import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MoodSheet } from './MoodSheet'

const api = vi.hoisted(() => ({ saveMood: vi.fn().mockResolvedValue(undefined), deleteMood: vi.fn() }))
vi.mock('../api/wellbeing', async (orig) => ({ ...(await orig<object>()), ...api }))

describe('MoodSheet', () => {
  test('ten scores to pick from and a note; Save sends them for the day', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MoodSheet open day="2026-12-22" onClose={() => {}} />
      </QueryClientProvider>,
    )
    const scores = screen.getByRole('group', { name: 'Mood' })
    expect(within(scores).getAllByRole('button')).toHaveLength(10)
    const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.click(within(scores).getByRole('button', { name: '8 points' }))
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'Good day' } })
    fireEvent.click(save)
    await waitFor(() => expect(api.saveMood).toHaveBeenCalledWith('2026-12-22', 8, 'Good day'))
  })
})
