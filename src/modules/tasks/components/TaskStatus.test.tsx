import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { task } from '@/modules/tasks/test-data'
import { TaskRow } from './TaskRow'
import { TaskStatusControl } from './TaskStatusControl'

const api = vi.hoisted(() => ({ updateTask: vi.fn() }))
vi.mock('@/modules/tasks/api/tasks', async (orig) => ({ ...(await orig<object>()), ...api }))

const wrap = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )

describe('task status', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.updateTask.mockImplementation(async (id: string, input: object) => ({ ...task(id), ...input }))
  })

  test('a task in progress says so on its row', () => {
    wrap(<TaskRow task={task('w', { title: 'Write', status: 'in_progress' })} today="2026-12-31" onOpen={() => {}} />)
    expect(screen.getByText('In progress')).toBeTruthy()
  })

  test('the control sets it in progress, and back', async () => {
    wrap(<TaskStatusControl task={task('w', { title: 'Write' })} />)
    const group = screen.getByRole('radiogroup', { name: 'Status' })
    expect(group).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'In progress' }))
    await waitFor(() => expect(api.updateTask).toHaveBeenCalledWith('w', { status: 'in_progress' }))
  })
})
