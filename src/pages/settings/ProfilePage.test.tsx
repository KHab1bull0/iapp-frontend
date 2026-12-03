import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/core/contexts/AuthContext'
import { fakeToken } from '@/test/jwt'
import { ProfilePage } from './ProfilePage'

const api = vi.hoisted(() => ({
  fetchProfile: vi.fn(),
  updateProfile: vi.fn(),
  sendEmailCode: vi.fn(),
  verifyEmailCode: vi.fn(),
}))
vi.mock('@/core/api/profile', () => api)

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('ProfilePage', () => {
  beforeEach(() => {
    localStorage.setItem('token', fakeToken('u1', 'bobby'))
    api.fetchProfile.mockResolvedValue({
      id: 'u1',
      username: 'bobby',
      displayName: null,
      createdAt: '2026-05-18T10:00:00.000Z',
    })
    api.updateProfile.mockImplementation(async ({ displayName }: { displayName: string }) => ({
      id: 'u1',
      username: 'bobby',
      displayName: displayName.trim() || null,
      createdAt: '2026-05-18T10:00:00.000Z',
    }))
  })

  test('shows the username as read-only', async () => {
    renderPage()
    const username = await screen.findByLabelText('Username')
    expect((username as HTMLInputElement).value).toBe('bobby')
    expect((username as HTMLInputElement).readOnly).toBe(true)
  })

  test('saves a new display name', async () => {
    renderPage()
    const name = (await screen.findByLabelText('Display name')) as HTMLInputElement
    await waitFor(() => expect(name.disabled).toBe(false))
    fireEvent.change(name, { target: { value: 'Habibullo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ displayName: 'Habibullo' }))
  })

  test('while the profile loads: a skeleton in its shape, and no name field to type into yet', async () => {
    api.fetchProfile.mockReturnValue(new Promise(() => {}))
    const { container } = renderPage()
    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).not.toBeNull())
    expect(screen.getByText('Loading…')).toBeTruthy()
    // Typing now would be overwritten by the saved name when it arrives.
    expect(screen.queryByLabelText('Display name')).toBeNull()
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
  })

  test('the skeleton gives way to the profile', async () => {
    const { container } = renderPage()
    await screen.findByLabelText('Display name')
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.queryByText('Loading…')).toBeNull()
  })

  test('Save is disabled and says so while the request runs', async () => {
    api.updateProfile.mockReturnValue(new Promise(() => {}))
    renderPage()
    const name = (await screen.findByLabelText('Display name')) as HTMLInputElement
    await waitFor(() => expect(name.disabled).toBe(false))
    fireEvent.change(name, { target: { value: 'Habibullo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const saving = (await screen.findByRole('button', { name: 'Saving…' })) as HTMLButtonElement
    expect(saving.disabled).toBe(true)
  })

  test('Save stays disabled until the name changes', async () => {
    renderPage()
    await screen.findByLabelText('Display name')
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
  })

  describe('email', () => {
    test('none yet: type it, a code goes to it, the right code puts it on the account', async () => {
      api.sendEmailCode.mockResolvedValue(undefined)
      api.verifyEmailCode.mockResolvedValue({ email: 'me@example.com' })
      renderPage()
      const card = await screen.findByRole('region', { name: 'Email' })
      expect(card.textContent).toContain('No email yet')
      fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'me@example.com' } })
      fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
      await waitFor(() => expect(api.sendEmailCode).toHaveBeenCalledWith('me@example.com'))
      expect(await screen.findByText(/sent to me@example.com/)).toBeTruthy()
      // Resend waits a minute.
      expect(screen.getByRole('button', { name: /Send again/ }).hasAttribute('disabled')).toBe(true)
      fireEvent.change(screen.getByRole('textbox', { name: 'Code' }), { target: { value: '12 34 56' } })
      // From now on the server has it.
      api.fetchProfile.mockResolvedValue({
        id: 'u1',
        username: 'bobby',
        email: 'me@example.com',
        displayName: null,
        createdAt: '2026-05-18T10:00:00.000Z',
      })
      fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
      await waitFor(() => expect(api.verifyEmailCode).toHaveBeenCalledWith('123456'))
      expect(await screen.findByText('me@example.com')).toBeTruthy()
    })

    test('a linked email shows, with a way to change it', async () => {
      api.fetchProfile.mockResolvedValue({
        id: 'u1',
        username: 'bobby',
        email: 'me@example.com',
        displayName: null,
        createdAt: '2026-05-18T10:00:00.000Z',
      })
      renderPage()
      expect(await screen.findByText('me@example.com')).toBeTruthy()
      expect(screen.getByText('Verified')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Change' }))
      expect(screen.getByRole('textbox', { name: 'Email' })).toBeTruthy()
    })

    test('a taken email is said so', async () => {
      api.sendEmailCode.mockRejectedValue({ response: { status: 409, data: { message: 'errors.email_taken' } } })
      renderPage()
      await screen.findByRole('region', { name: 'Email' })
      fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'x@example.com' } })
      fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
      expect(await screen.findByText('This email is on another account')).toBeTruthy()
    })
  })
})
