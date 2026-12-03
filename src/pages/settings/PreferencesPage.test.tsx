import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LanguageProvider } from '@/core/i18n'
import { PreferencesPage } from './PreferencesPage'

describe('PreferencesPage', () => {
  test('switching to Uzbek changes the page at once and is remembered', () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <PreferencesPage />
        </MemoryRouter>
      </LanguageProvider>,
    )
    expect(screen.getByRole('heading', { name: 'Preferences' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: "O'zbekcha" }))
    expect(screen.getByRole('heading', { name: 'Afzalliklar' })).toBeTruthy()
    expect(screen.getByText('Ilova tili')).toBeTruthy()
    expect(localStorage.getItem('iapp-lang')).toBe('uz')
  })

  test('text size: every page scales from it, and it is remembered on this device', () => {
    localStorage.removeItem('iapp-text-size')
    render(
      <LanguageProvider>
        <MemoryRouter>
          <PreferencesPage />
        </MemoryRouter>
      </LanguageProvider>,
    )
    const group = screen.getByRole('radiogroup', { name: 'Text size' })
    expect(screen.getByRole('radio', { name: 'Medium' }).getAttribute('aria-checked')).toBe('true')
    expect(group).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Large' }))
    expect(screen.getByRole('radio', { name: 'Large' }).getAttribute('aria-checked')).toBe('true')
    expect(document.documentElement.style.getPropertyValue('--fs-scale')).toBe('1.12')
    expect(localStorage.getItem('iapp-text-size')).toBe('large')
    fireEvent.click(screen.getByRole('radio', { name: 'Medium' }))
    expect(document.documentElement.style.getPropertyValue('--fs-scale')).toBe('1')
  })
})

describe('applyStoredTextSize', () => {
  test('a broken or missing value is Medium', async () => {
    const { applyStoredTextSize } = await import('@/core/lib/textSize')
    localStorage.setItem('iapp-text-size', 'huge!')
    applyStoredTextSize()
    expect(document.documentElement.style.getPropertyValue('--fs-scale')).toBe('1')
    localStorage.setItem('iapp-text-size', 'small')
    applyStoredTextSize()
    expect(document.documentElement.style.getPropertyValue('--fs-scale')).toBe('0.9')
    localStorage.removeItem('iapp-text-size')
    applyStoredTextSize()
  })
})
