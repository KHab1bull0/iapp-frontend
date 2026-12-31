import { fireEvent, screen } from '@testing-library/react'

/** Opens an app Select (desktop: Radix) by its trigger and picks the option by name. */
export function pickOption(trigger: HTMLElement, name: string) {
  fireEvent.keyDown(trigger, { key: 'Enter' })
  fireEvent.keyDown(screen.getByRole('option', { name }), { key: 'Enter' })
}
