import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { pickOption } from '@/test/select'
import { Select } from './Select'

const media = vi.hoisted(() => ({ mobile: false }))
vi.mock('@/core/hooks/useMediaQuery', () => ({ useIsMobile: () => media.mobile }))

const OPTIONS = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
]

describe('Select', () => {
  beforeEach(() => {
    media.mobile = false
  })

  test("on a computer, the app's own list: the value on the button, a pick from the list", () => {
    const onChange = vi.fn()
    render(<Select value="todo" onChange={onChange} options={OPTIONS} label="Status" />)
    const trigger = screen.getByRole('combobox', { name: 'Status' })
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.textContent).toContain('To do')
    pickOption(trigger, 'In progress')
    expect(onChange).toHaveBeenCalledWith('in_progress')
  })

  test("on a phone, the phone's own picker (a native select)", () => {
    media.mobile = true
    const onChange = vi.fn()
    render(<Select value="todo" onChange={onChange} options={OPTIONS} label="Status" />)
    const select = screen.getByRole('combobox', { name: 'Status' }) as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    fireEvent.change(select, { target: { value: 'in_progress' } })
    expect(onChange).toHaveBeenCalledWith('in_progress')
  })
})
