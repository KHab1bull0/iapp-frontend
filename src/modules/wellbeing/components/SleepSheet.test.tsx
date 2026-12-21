import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SleepSheet } from './SleepSheet'

const api = vi.hoisted(() => ({ saveSleep: vi.fn().mockResolvedValue({}), deleteSleep: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../api/wellbeing', async (orig) => ({ ...(await orig<object>()), ...api }))

function open(props: Partial<Parameters<typeof SleepSheet>[0]> = {}) {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SleepSheet open day="2026-12-22" onClose={onClose} {...props} />
    </QueryClientProvider>,
  )
  return { onClose }
}
const set = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('SleepSheet', () => {
  test('a bed time later than the wake time is the evening before; the wakings go with it', async () => {
    const { onClose } = open()
    set('In bed', '23:30')
    set('Up', '07:00')
    set('Woke (times)', '1')
    set('Awake (minutes)', '20')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.saveSleep).toHaveBeenCalledWith(
        { start: '2026-12-21T23:30', end: '2026-12-22T07:00', wakings: 1, awakeMinutes: 20 },
        undefined,
      ),
    )
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  test('a nap: both times on the day', async () => {
    open()
    set('In bed', '14:00')
    set('Up', '14:40')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.saveSleep).toHaveBeenCalledWith(
        { start: '2026-12-22T14:00', end: '2026-12-22T14:40', wakings: 0, awakeMinutes: 0 },
        undefined,
      ),
    )
  })

  test('editing one starts from it, and it can be deleted', async () => {
    open({
      sleep: { id: 's1', day: '2026-12-22', start: '2026-12-21T23:00', end: '2026-12-22T06:30', wakings: 2, awakeMinutes: 15, minutes: 435 },
    })
    expect((screen.getByLabelText('In bed') as HTMLInputElement).value).toBe('23:00')
    expect((screen.getByLabelText('Woke (times)') as HTMLInputElement).value).toBe('2')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.deleteSleep).toHaveBeenCalledWith('s1'))
  })
})
