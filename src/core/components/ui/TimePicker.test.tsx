import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { TimePicker } from './TimePicker'

function Harness({ initial, onChange }: { initial: string; onChange?: (t: string) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <TimePicker
        value={value}
        onChange={(t) => {
          setValue(t)
          onChange?.(t)
        }}
        now={() => '05:42'}
      />
      <output data-testid="value" data-value={value} />
    </>
  )
}

const value = () => screen.getByTestId('value').getAttribute('data-value')

describe('TimePicker', () => {
  test('shows the time; picking an hour keeps the minutes, picking minutes keeps the hour', () => {
    render(<Harness initial="14:30" />)
    expect(screen.getByText('14:30')).toBeTruthy()
    const hours = screen.getByRole('group', { name: 'Hour' })
    expect(within(hours).getByRole('button', { name: '14' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(within(hours).getByRole('button', { name: '05' }))
    expect(value()).toBe('05:30')
    fireEvent.click(within(screen.getByRole('group', { name: 'Minute' })).getByRole('button', { name: '45' }))
    expect(value()).toBe('05:45')
  })

  test('a minute either way, across the hour and midnight', () => {
    render(<Harness initial="00:00" />)
    fireEvent.click(screen.getByRole('button', { name: 'A minute earlier' }))
    expect(value()).toBe('23:59')
    fireEvent.click(screen.getByRole('button', { name: 'A minute later' }))
    expect(value()).toBe('00:00')
  })

  test('"Now" sets the clock time; with none yet it starts from now', () => {
    render(<Harness initial="" />)
    expect(screen.getByText('05:42')).toBeTruthy()
    fireEvent.click(within(screen.getByRole('group', { name: 'Hour' })).getByRole('button', { name: '06' }))
    expect(value()).toBe('06:42')
    fireEvent.click(screen.getByRole('button', { name: 'Now' }))
    expect(value()).toBe('05:42')
  })

  test('takes no focus, so no keyboard comes up on a phone', () => {
    render(<Harness initial="14:30" />)
    expect(document.querySelector('input')).toBeNull()
  })
})
