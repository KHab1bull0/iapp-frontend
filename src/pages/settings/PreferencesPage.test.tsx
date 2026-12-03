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

  test('text size: a slider, every page scales from it, remembered on this device', () => {
    localStorage.removeItem('iapp-text-size')
    render(
      <LanguageProvider>
        <MemoryRouter>
          <PreferencesPage />
        </MemoryRouter>
      </LanguageProvider>,
    )
    const slider = screen.getByRole('slider', { name: 'Text size' }) as HTMLInputElement
    expect(slider.value).toBe('100')
    expect(slider.min).toBe('70')
    expect(slider.max).toBe('140')
    fireEvent.change(slider, { target: { value: '120' } })
    expect(screen.getByText('120%')).toBeTruthy()
    expect(document.documentElement.style.getPropertyValue('--fs-scale')).toBe('1.2')
    expect(localStorage.getItem('iapp-text-size')).toBe('1.2')
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(slider.value).toBe('100')
    expect(document.documentElement.style.getPropertyValue('--fs-scale')).toBe('1')
  })
})

describe('applyStoredTextSize', () => {
  test('a kept number is used within bounds; nonsense is 100%; the old named sizes still read', async () => {
    const { applyStoredTextSize } = await import('@/core/lib/textSize')
    const scale = () => document.documentElement.style.getPropertyValue('--fs-scale')
    for (const [kept, want] of [
      ['1.15', '1.15'],
      ['9', '1.4'],
      ['0.2', '0.7'],
      ['0.75', '0.75'],
      ['huge!', '1'],
      ['large', '1.12'],
      ['small', '0.9'],
    ]) {
      localStorage.setItem('iapp-text-size', kept)
      applyStoredTextSize()
      expect(scale(), kept).toBe(want)
    }
    localStorage.removeItem('iapp-text-size')
    applyStoredTextSize()
  })
})
