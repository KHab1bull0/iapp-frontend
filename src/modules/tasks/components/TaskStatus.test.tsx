import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { task } from '@/modules/tasks/test-data'
import { TaskRow } from './TaskRow'
import { TaskStatusControl } from './TaskStatusControl'
import { pickOption } from '@/test/select'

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

  test('a select sets it in progress', async () => {
    wrap(<TaskStatusControl task={task('w', { title: 'Write' })} />)
    const select = screen.getByRole('combobox', { name: 'Status' })
    expect(select.textContent).toContain('To do')
    pickOption(select, 'In progress')
    await waitFor(() => expect(api.updateTask).toHaveBeenCalledWith('w', { status: 'in_progress' }))
  })
})
