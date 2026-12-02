import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { BackButton } from './BackButton'

describe('BackButton', () => {
  test('with no page before it in the app, goes to its fallback', () => {
    render(
      <MemoryRouter initialEntries={['/finance/settings/rate']}>
        <Routes>
          <Route path="/finance/settings/rate" element={<BackButton fallback="/finance" />} />
          <Route path="/finance" element={<h1>Finance</h1>} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: 'Finance' })).toBeTruthy()
  })
})
